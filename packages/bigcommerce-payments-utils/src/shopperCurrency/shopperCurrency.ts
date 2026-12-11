import { type PaymentMethod } from '@bigcommerce/checkout-sdk';

/**
 * The currency the shopper can pay in at checkout, at PayPal's FX rate (PAYPAL-7373).
 * Sent by BCP in `initializationData.shopperCurrencyOffer`. The cart stays in the store
 * currency; only the PayPal order is charged in this currency.
 */
export interface ShopperCurrencyOffer {
    currency: string;
    exchangeRate: string;
    fxId: string;
    expiryTime: string;
    countryCode: string;
    // The shopper pays in this currency
    isSelected: boolean;
    // The shopper chose a currency for the cart (this one or the cart's)
    hasShopperChoice: boolean;
}

function isCurrencyCode(value: unknown): value is string {
    return typeof value === 'string' && /^[A-Z]{3}$/.test(value);
}

function isCountryCode(value: unknown): value is string {
    return typeof value === 'string' && /^[A-Z]{2}$/.test(value);
}

function isExchangeRate(value: unknown): value is string {
    return typeof value === 'string' && Number(value) > 0 && Number.isFinite(Number(value));
}

// The offer is formatted while rendering, so an offer that cannot be shown is not offered at all
function isShopperCurrencyOffer(offer: unknown): offer is ShopperCurrencyOffer {
    return (
        typeof offer === 'object' &&
        offer !== null &&
        'currency' in offer &&
        isCurrencyCode(offer.currency) &&
        'exchangeRate' in offer &&
        isExchangeRate(offer.exchangeRate) &&
        'fxId' in offer &&
        typeof offer.fxId === 'string' &&
        'expiryTime' in offer &&
        typeof offer.expiryTime === 'string' &&
        'countryCode' in offer &&
        isCountryCode(offer.countryCode)
    );
}

export function getShopperCurrencyOffer(method: PaymentMethod): ShopperCurrencyOffer | undefined {
    const offer: unknown = method.initializationData?.shopperCurrencyOffer;

    return isShopperCurrencyOffer(offer) ? offer : undefined;
}

function getFractionDigits(currency: string): number {
    return (
        new Intl.NumberFormat('en-US', { style: 'currency', currency }).resolvedOptions()
            .maximumFractionDigits ?? 2
    );
}

/**
 * The amount in the shopper's currency: the same half-up rounding to the currency's minor unit
 * BigPay uses for the PayPal order.
 */
export function convertAmount(amount: number, exchangeRate: string, currency: string): number {
    const factor = 10 ** getFractionDigits(currency);
    // Drops the binary floating point error (1.005 * 100 = 100.49999999999999) before rounding
    const minorUnits = Number((amount * Number(exchangeRate) * factor).toPrecision(15));

    return Math.round(minorUnits) / factor;
}

export function formatMoney(amount: number, currency: string): string {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency,
        currencyDisplay: 'narrowSymbol',
    }).format(amount);
}

// Up to 4 decimals, and 4 significant digits for a rate below 1 (1 IDR = 0.00006312 USD)
export function formatRate(exchangeRate: string): string {
    const rate = Number(exchangeRate);

    return new Intl.NumberFormat(
        'en-US',
        rate < 1 ? { maximumSignificantDigits: 4 } : { maximumFractionDigits: 4 },
    ).format(rate);
}

export function getCountryName(countryCode: string): string {
    try {
        return new Intl.DisplayNames(['en'], { type: 'region' }).of(countryCode) ?? countryCode;
    } catch {
        return countryCode;
    }
}
