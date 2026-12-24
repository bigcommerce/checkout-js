type StripeAppearanceValues = string | string[] | number | undefined;

export interface StripeAppearanceOptions {
    variables?: Record<string, StripeAppearanceValues>;

    rules?: Record<string, Record<string, StripeAppearanceValues>>;
}

interface CssFontSource {
    cssSrc: string;
}

interface CustomFontSource {
    family: string;
    src: string;
    display?: string;
    style?: string;
    unicodeRange?: string;
    weight?: string;
}

export type StripeCustomFont = CssFontSource | CustomFontSource;
