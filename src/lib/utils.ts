import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format as formatGregorian } from "date-fns";
import { format as formatJalali } from "date-fns-jalali";
import type { LocaleCode } from "@/types/domain";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"] as const;

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (digit) => PERSIAN_DIGITS[Number(digit)] ?? digit);
}

export function formatLocalizedNumber(value: number | string, locale: LocaleCode): string {
  return locale === "fa" ? toPersianDigits(value) : String(value);
}

/**
 * Formats dates automatically in Gregorian (English LTR) or Jalali/Shamsi (Persian RTL).
 */
export function formatLocalizedDate(
  date: Date | string,
  locale: LocaleCode,
  pattern = "dd MMM yyyy"
): string {
  const parsed = typeof date === "string" ? new Date(date) : date;
  if (locale === "fa") {
    return toPersianDigits(formatJalali(parsed, pattern));
  }
  return formatGregorian(parsed, pattern);
}
