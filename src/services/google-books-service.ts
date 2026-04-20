import { requestUrl } from "obsidian";

import type { Book } from "../types/book";

type GoogleBooksIndustryIdentifier = {
  type?: string;
  identifier?: string;
};

type GoogleBooksVolume = {
  id?: string;
  volumeInfo?: {
    title?: string;
    authors?: string[];
    publisher?: string;
    publishedDate?: string;
    description?: string;
    imageLinks?: {
      thumbnail?: string;
      smallThumbnail?: string;
    };
    industryIdentifiers?: GoogleBooksIndustryIdentifier[];
  };
};

type GoogleBooksResponse = {
  items?: GoogleBooksVolume[];
  totalItems?: number;
};

const SEARCH_RESULT_LIMIT = 30;
const GOOGLE_BOOKS_PAGE_SIZE = 20;

export class GoogleBooksService {
  async searchByTitle(title: string): Promise<Book[]> {
    const normalizedTitle = title.trim();
    const errors: string[] = [];

    try {
      const primaryBooks = await this.fetchBooks(`intitle:${normalizedTitle}`);
      if (primaryBooks.length > 0) {
        return this.rankBooks(normalizedTitle, primaryBooks);
      }
    } catch (error) {
      errors.push(this.toErrorMessage(error));
    }

    try {
      const fallbackBooks = await this.fetchBooks(normalizedTitle);
      return this.rankBooks(normalizedTitle, fallbackBooks);
    } catch (error) {
      errors.push(this.toErrorMessage(error));
    }

    throw new Error(errors.join(" / "));
  }

  private async fetchBooks(queryText: string): Promise<Book[]> {
    const query = encodeURIComponent(queryText);
    const books: Book[] = [];
    let startIndex = 0;
    let totalItems = Number.POSITIVE_INFINITY;

    while (books.length < SEARCH_RESULT_LIMIT && startIndex < totalItems) {
      const pageSize = Math.min(GOOGLE_BOOKS_PAGE_SIZE, SEARCH_RESULT_LIMIT - books.length);
      const url = `https://www.googleapis.com/books/v1/volumes?q=${query}&maxResults=${pageSize}&startIndex=${startIndex}`;

      let responseText = "";

      try {
        const response = await requestUrl({
          url,
          method: "GET",
          headers: {
            Accept: "application/json",
          },
        });

        responseText = response.text;

        if (response.status >= 400) {
          throw new Error(`Google Books API error: ${response.status}`);
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(`Google Books API request failed: ${message}`);
      }

      try {
        const data = JSON.parse(responseText) as GoogleBooksResponse;
        const items = data.items ?? [];
        const normalizedBooks = items
          .map((item) => this.normalizeBook(item))
          .filter((book): book is Book => book !== null);

        books.push(...normalizedBooks);
        totalItems = typeof data.totalItems === "number" ? data.totalItems : books.length;

        if (items.length === 0) {
          break;
        }

        startIndex += items.length;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(`Google Books API response parse failed: ${message}`);
      }
    }

    return books;
  }

  private normalizeBook(item: GoogleBooksVolume): Book | null {
    const volumeInfo = item.volumeInfo;
    const title = volumeInfo?.title?.trim();

    if (!title) {
      return null;
    }

    const isbn = this.pickIsbn(volumeInfo.industryIdentifiers ?? []);
    const rawCoverUrl =
      volumeInfo.imageLinks?.thumbnail ?? volumeInfo.imageLinks?.smallThumbnail ?? "";
    const coverUrl = rawCoverUrl.replace(/^http:\/\//u, "https://");

    return {
      title,
      authors: (volumeInfo.authors ?? []).map((author) => author.trim()).filter(Boolean),
      publisher: volumeInfo.publisher?.trim() ?? "",
      publishedDate: volumeInfo.publishedDate?.trim() ?? "",
      isbn,
      description: volumeInfo.description?.trim() ?? "",
      coverUrl,
      source: "google-books",
      sourceId: item.id?.trim() ?? "",
    };
  }

  private pickIsbn(identifiers: GoogleBooksIndustryIdentifier[]): string {
    const isbn13 = identifiers.find((identifier) => identifier.type === "ISBN_13")?.identifier;
    const isbn10 = identifiers.find((identifier) => identifier.type === "ISBN_10")?.identifier;

    return isbn13?.trim() ?? isbn10?.trim() ?? "";
  }

  private toErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }

  private rankBooks(query: string, books: Book[]): Book[] {
    const normalizedQuery = this.normalizeForComparison(query);
    const uniqueBooks = new Map<string, Book>();

    for (const book of books) {
      const key = book.sourceId || `${book.title}::${book.authors.join(",")}`;
      if (!uniqueBooks.has(key)) {
        uniqueBooks.set(key, book);
      }
    }

    return Array.from(uniqueBooks.values())
      .sort((left, right) => this.scoreBook(right, normalizedQuery) - this.scoreBook(left, normalizedQuery))
      .slice(0, SEARCH_RESULT_LIMIT);
  }

  private scoreBook(book: Book, normalizedQuery: string): number {
    const normalizedTitle = this.normalizeForComparison(book.title);
    const normalizedAuthors = this.normalizeForComparison(book.authors.join(" "));
    let score = 0;

    if (normalizedTitle === normalizedQuery) {
      score += 1000;
    }

    if (normalizedTitle.startsWith(normalizedQuery)) {
      score += 500;
    }

    if (normalizedTitle.includes(normalizedQuery)) {
      score += 250;
    }

    if (normalizedAuthors.includes(normalizedQuery)) {
      score += 50;
    }

    if (book.coverUrl) {
      score += 10;
    }

    if (book.isbn) {
      score += 5;
    }

    return score;
  }

  private normalizeForComparison(value: string): string {
    return value.toLowerCase().replace(/\s+/gu, "");
  }
}
