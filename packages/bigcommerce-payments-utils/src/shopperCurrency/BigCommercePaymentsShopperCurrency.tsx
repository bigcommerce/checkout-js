import { type PaymentMethod } from '@bigcommerce/checkout-sdk';
import classNames from 'classnames';
import React, { type FunctionComponent, useCallback, useEffect, useRef, useState } from 'react';

import { useCheckout } from '@bigcommerce/checkout/contexts';
import { TranslatedString } from '@bigcommerce/checkout/locale';

import {
    convertAmount,
    formatMoney,
    formatRate,
    getCountryName,
    getShopperCurrencyOffer,
} from './shopperCurrency';

import './BigCommercePaymentsShopperCurrency.scss';

// Reload the rate a minute before PayPal's quote expires
const RATE_REFRESH_LEAD_TIME_MS = 60 * 1000;
// A quote that is already about to expire (or a fast shopper clock) waits this long, so the
// refresh never runs back to back
const RATE_REFRESH_MIN_DELAY_MS = 30 * 1000;

/**
 * The choice between paying in the shopper's currency at PayPal's FX rate and paying in the
 * store currency, above the payment methods.
 * Shopper-facing text (in the locale package) is a placeholder until Legal confirms the
 * disclosure (LEG-23418).
 */
const BigCommercePaymentsShopperCurrency: FunctionComponent<{ method: PaymentMethod }> = ({
    method,
}) => {
    const { checkoutService, checkoutState, errorLogger } = useCheckout();
    const [isLoading, setIsLoading] = useState(false);
    const [hasError, setHasError] = useState(false);
    // Bumped to try a rate refresh again after one that did not load
    const [refreshRetryCount, setRefreshRetryCount] = useState(0);
    const isPreselectedRef = useRef(false);
    const isChoosingRef = useRef(false);
    const refreshedExpiryTimeRef = useRef<string>();

    const cart = checkoutState.data.getCart();
    const checkout = checkoutState.data.getCheckout();
    const cartCurrency = cart?.currency.code;
    const shopperCurrencyOffer = getShopperCurrencyOffer(method);
    // There is nothing to choose when the offer is in the cart's own currency
    const offer =
        shopperCurrencyOffer && shopperCurrencyOffer.currency !== cartCurrency
            ? shopperCurrencyOffer
            : undefined;

    // The choice is kept for the cart: the checkout loads the payment methods with it once,
    // and BigPay charges the cart's PayPal order in the chosen currency.
    // Resolves to whether the payment methods were loaded. Only a reload the shopper asked for
    // shows an error: a silent one (preselect, rate refresh) leaves the current choice as it is.
    const choose = useCallback(
        async (
            currency: string,
            { fxId, isSilent = false }: { fxId?: string; isSilent?: boolean } = {},
        ): Promise<boolean> => {
            // One reload at a time: the payment methods it loads carry the latest offer
            if (isChoosingRef.current) {
                return false;
            }

            isChoosingRef.current = true;
            setIsLoading(true);

            if (!isSilent) {
                setHasError(false);
            }

            try {
                await checkoutService.loadPaymentMethods({
                    params: { presentmentCurrency: currency, ...(fxId ? { fxId } : {}) },
                });

                return true;
            } catch (error) {
                // Logged, not passed to onUnhandledError: that opens checkout's error modal,
                // while this failure is shown inline (or retried, for a silent reload)
                errorLogger?.log(error instanceof Error ? error : new Error(String(error)));

                if (!isSilent) {
                    setHasError(true);
                }

                return false;
            } finally {
                isChoosingRef.current = false;
                setIsLoading(false);
            }
        },
        [checkoutService, errorLogger],
    );

    // The shopper's currency is preselected, as in Stripe Adaptive Pricing (Legal to confirm).
    // Not again once it is selected: a remount must not reload the payment methods.
    useEffect(() => {
        if (!offer || offer.hasShopperChoice || offer.isSelected || isPreselectedRef.current) {
            return;
        }

        isPreselectedRef.current = true;
        void choose(offer.currency, { fxId: offer.fxId, isSilent: true });
    }, [offer, choose]);

    // PayPal refreshes rates daily: get the new rate before the quote expires, once per quote.
    useEffect(() => {
        if (!offer || !cartCurrency || refreshedExpiryTimeRef.current === offer.expiryTime) {
            return;
        }

        const delay = Date.parse(offer.expiryTime) - Date.now() - RATE_REFRESH_LEAD_TIME_MS;

        if (Number.isNaN(delay)) {
            return;
        }

        const { expiryTime } = offer;
        const timer = setTimeout(
            () => {
                // Marked before the reload: the offer it loads may keep the same quote
                refreshedExpiryTimeRef.current = expiryTime;

                void choose(offer.isSelected ? offer.currency : cartCurrency, {
                    isSilent: true,
                }).then((isLoaded) => {
                    // A failed or skipped refresh leaves the expired quote: try it again
                    if (!isLoaded && refreshedExpiryTimeRef.current === expiryTime) {
                        refreshedExpiryTimeRef.current = undefined;
                        setRefreshRetryCount((count) => count + 1);
                    }
                });
            },
            Math.max(delay, RATE_REFRESH_MIN_DELAY_MS),
        );

        return () => clearTimeout(timer);
    }, [offer, cartCurrency, choose, refreshRetryCount]);

    if (!offer || !cartCurrency || !checkout) {
        return null;
    }

    const cartAmount = checkout.outstandingBalance;
    const shopperAmount = convertAmount(cartAmount, offer.exchangeRate, offer.currency);
    const isShopperCurrencySelected = offer.isSelected;

    const renderOption = (
        currency: string,
        amount: number,
        isSelected: boolean,
        onSelect: () => void,
    ) => (
        <button
            aria-pressed={isSelected}
            className={classNames(
                'bcp-shopper-currency-option',
                'optimizedCheckout-form-checklist-item',
                {
                    'bcp-shopper-currency-option--selected': isSelected,
                },
            )}
            data-test={`bcp-shopper-currency-option-${currency}`}
            disabled={isLoading}
            onClick={isSelected ? undefined : onSelect}
            type="button"
        >
            <span className="bcp-shopper-currency-code optimizedCheckout-contentPrimary">
                {currency}
            </span>
            <span className="bcp-shopper-currency-amount optimizedCheckout-contentPrimary">
                {formatMoney(amount, currency)}
            </span>
        </button>
    );

    return (
        <div className="bcp-shopper-currency" data-test="bcp-shopper-currency">
            <div className="bcp-shopper-currency-options">
                {renderOption(offer.currency, shopperAmount, isShopperCurrencySelected, () => {
                    void choose(offer.currency, { fxId: offer.fxId });
                })}
                {renderOption(cartCurrency, cartAmount, !isShopperCurrencySelected, () => {
                    void choose(cartCurrency);
                })}
            </div>
            <div className="bcp-shopper-currency-details optimizedCheckout-contentSecondary">
                <p>
                    <TranslatedString
                        data={{
                            cartCurrency,
                            exchangeRate: formatRate(offer.exchangeRate),
                            shopperCurrency: offer.currency,
                        }}
                        id="payment.bigcommerce_payments_shopper_currency_rate_text"
                    />
                </p>
                <p>
                    <TranslatedString
                        data={{ countryName: getCountryName(offer.countryCode) }}
                        id="payment.bigcommerce_payments_shopper_currency_country_text"
                    />
                </p>
                {hasError && (
                    <p
                        className="bcp-shopper-currency-error"
                        data-test="bcp-shopper-currency-error"
                        role="alert"
                    >
                        <TranslatedString id="payment.bigcommerce_payments_shopper_currency_update_error" />
                    </p>
                )}
                {isShopperCurrencySelected && (
                    <p className="bcp-shopper-currency-other-methods">
                        <TranslatedString
                            data={{ cartCurrency }}
                            id="payment.bigcommerce_payments_shopper_currency_other_methods_text"
                        />{' '}
                        <button
                            className="bcp-shopper-currency-pay-in-cart-currency"
                            data-test="bcp-shopper-currency-pay-in-cart-currency"
                            disabled={isLoading}
                            onClick={() => {
                                void choose(cartCurrency);
                            }}
                            type="button"
                        >
                            <TranslatedString
                                data={{ cartCurrency }}
                                id="payment.bigcommerce_payments_shopper_currency_pay_in_cart_currency_action"
                            />
                        </button>
                    </p>
                )}
            </div>
        </div>
    );
};

export default BigCommercePaymentsShopperCurrency;
