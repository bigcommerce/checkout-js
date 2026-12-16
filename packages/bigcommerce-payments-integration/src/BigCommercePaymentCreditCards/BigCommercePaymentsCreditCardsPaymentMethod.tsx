import { type CardInstrument, type LegacyHostedFormOptions } from '@bigcommerce/checkout-sdk';
import { createBigCommercePaymentsCreditCardsPaymentStrategy } from '@bigcommerce/checkout-sdk/integrations/bigcommerce-payments';
import { compact, forIn } from 'lodash';
import React, {
    type FunctionComponent,
    type ReactNode,
    useCallback,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';

import { getShopperCurrencyOffer } from '@bigcommerce/checkout/bigcommerce-payments-utils';
import {
    CreditCardPaymentMethodComponent,
    type CreditCardPaymentMethodProps,
} from '@bigcommerce/checkout/credit-card-integration';
import {
    getHostedCreditCardValidationSchema,
    getHostedInstrumentValidationSchema,
    HostedCreditCardFieldset,
    HostedCreditCardValidation,
} from '@bigcommerce/checkout/hosted-credit-card-integration';
import {
    CreditCardCustomerCodeField,
    CreditCardInputStylesType,
    getCreditCardInputStyles,
    isInstrumentCardCodeRequiredSelector,
    isInstrumentCardNumberRequiredSelector,
} from '@bigcommerce/checkout/instrument-utils';
import {
    type PaymentMethodProps,
    type PaymentMethodResolveId,
    toResolvableComponent,
} from '@bigcommerce/checkout/payment-integration-api';
import { LoadingOverlay } from '@bigcommerce/checkout/ui';

const BigCommercePaymentsCreditCardsPaymentMethod: FunctionComponent<PaymentMethodProps> = (
    props,
) => {
    const { checkoutService, checkoutState, paymentForm, language, method } = props;

    const { cardCode, showCardHolderName, isHostedFormEnabled, requireCustomerCode } =
        method.config;

    // The card fields are loaded in the currency the shopper pays in, so a currency
    // choice made after they rendered re-initializes them in that currency
    const offer = getShopperCurrencyOffer(method);
    const shopperCurrencyKey = offer?.isSelected ? offer.currency : 'cart-currency';

    const [focusedFieldType, setFocusedFieldType] = useState<string>();
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [loadedCurrencyKey, setLoadedCurrencyKey] = useState(shopperCurrencyKey);
    // The card form keeps the shopper's card choice and loses it when it remounts,
    // so the remounted form starts from the choice the payment form holds
    const [instrumentIdBeforeRemount, setInstrumentIdBeforeRemount] = useState<string>();
    // Loads run one after another, so a load started before the currency changed finishes
    // before the next one starts: only the latest load may hide the overlay
    const latestLoadIdRef = useRef(0);
    // The currency of the card form that is mounted now
    const mountedCurrencyKeyRef = useRef(shopperCurrencyKey);

    // The card fields remount in the new currency, so show the overlay until they load again
    if (loadedCurrencyKey !== shopperCurrencyKey) {
        const instrumentId = paymentForm.getFieldValue('instrumentId');

        setLoadedCurrencyKey(shopperCurrencyKey);
        setInstrumentIdBeforeRemount(typeof instrumentId === 'string' ? instrumentId : undefined);
        setIsLoading(true);
    }

    // A layout effect, so it is set before the new form's own effects ask for a load
    useLayoutEffect(() => {
        mountedCurrencyKeyRef.current = shopperCurrencyKey;
        // Loads started for the previous currency must not hide the overlay any more
        latestLoadIdRef.current += 1;
    }, [shopperCurrencyKey]);

    const { setFieldTouched, setFieldValue, setSubmitted, submitForm } = paymentForm;
    const isInstrumentCardCodeRequiredProp = isInstrumentCardCodeRequiredSelector(checkoutState);
    const isInstrumentCardNumberRequiredProp =
        isInstrumentCardNumberRequiredSelector(checkoutState);

    // TODO: update checkout-sdk cardCode inteface with null value or check if it is possible to get cardCode as null at all
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    const isCardCodeRequired = cardCode || cardCode === null;
    const isCardHolderNameRequired = showCardHolderName ?? true;

    const getHostedFieldId: (name: string) => string = useCallback(
        (name) => {
            return `${compact([method.gateway, method.id]).join('-')}-${name}`;
        },
        [method],
    );

    const getHostedFormOptions: (
        selectedInstrument?: CardInstrument,
    ) => Promise<LegacyHostedFormOptions> = useCallback(
        async (selectedInstrument) => {
            const styleProps = ['color', 'fontFamily', 'fontSize', 'fontWeight'];

            const isInstrumentCardNumberRequired = selectedInstrument
                ? isInstrumentCardNumberRequiredProp(selectedInstrument, method)
                : false;
            const isInstrumentCardCodeRequired = selectedInstrument
                ? isInstrumentCardCodeRequiredProp(selectedInstrument, method)
                : false;

            // Info: to generate valid nonce for vaulted instrument with untrusted shipping address, all hosted fields must be rendered
            const shouldRenderHostedFields =
                isInstrumentCardNumberRequired || isInstrumentCardCodeRequired;

            let styleContainerId;

            if (selectedInstrument && shouldRenderHostedFields) {
                styleContainerId = getHostedFieldId('ccCvv');
            }

            if (!selectedInstrument) {
                styleContainerId = getHostedFieldId('ccNumber');
            }

            return {
                fields: selectedInstrument
                    ? {
                          cardCodeVerification: shouldRenderHostedFields
                              ? {
                                    accessibilityLabel: language.translate(
                                        'payment.credit_card_cvv_label',
                                    ),
                                    containerId: getHostedFieldId('ccCvv'),
                                    instrumentId: selectedInstrument.bigpayToken,
                                }
                              : undefined,
                          cardNumberVerification: shouldRenderHostedFields
                              ? {
                                    accessibilityLabel: language.translate(
                                        'payment.credit_card_number_label',
                                    ),
                                    containerId: getHostedFieldId('ccNumber'),
                                    instrumentId: selectedInstrument.bigpayToken,
                                }
                              : undefined,
                          cardExpiryVerification: shouldRenderHostedFields
                              ? {
                                    accessibilityLabel: language.translate(
                                        'payment.credit_card_expiry_label',
                                    ),
                                    containerId: getHostedFieldId('ccExpiry'),
                                    instrumentId: selectedInstrument.bigpayToken,
                                }
                              : undefined,
                      }
                    : {
                          cardCode: isCardCodeRequired
                              ? {
                                    accessibilityLabel: language.translate(
                                        'payment.credit_card_cvv_label',
                                    ),
                                    containerId: getHostedFieldId('ccCvv'),
                                }
                              : undefined,
                          cardExpiry: {
                              accessibilityLabel: language.translate(
                                  'payment.credit_card_expiration_label',
                              ),
                              containerId: getHostedFieldId('ccExpiry'),
                              placeholder: language.translate(
                                  'payment.credit_card_expiration_placeholder_text',
                              ),
                          },
                          cardName: {
                              accessibilityLabel: language.translate(
                                  'payment.credit_card_name_label',
                              ),
                              containerId: getHostedFieldId('ccName'),
                          },
                          cardNumber: {
                              accessibilityLabel: language.translate(
                                  'payment.credit_card_number_label',
                              ),
                              containerId: getHostedFieldId('ccNumber'),
                          },
                      },
                styles: styleContainerId
                    ? {
                          default: await getCreditCardInputStyles(styleContainerId, styleProps),
                          error: await getCreditCardInputStyles(
                              styleContainerId,
                              styleProps,
                              CreditCardInputStylesType.Error,
                          ),
                          focus: await getCreditCardInputStyles(
                              styleContainerId,
                              styleProps,
                              CreditCardInputStylesType.Focus,
                          ),
                      }
                    : {},
                onBlur: ({ fieldType }) => {
                    if (focusedFieldType === fieldType) {
                        setFocusedFieldType(undefined);
                    }
                },
                onCardTypeChange: ({ cardType }) => {
                    setFieldValue('hostedForm.cardType', cardType);
                },
                onEnter: () => {
                    setSubmitted(true);
                    submitForm();
                },
                onFocus: ({ fieldType }) => {
                    setFocusedFieldType(fieldType);
                },
                onValidate: ({ errors = {} }) => {
                    forIn(errors, (fieldErrors, fieldType) => {
                        const errorKey = `hostedForm.errors.${fieldType}`;

                        setFieldValue(
                            errorKey,
                            fieldErrors && fieldErrors[0].type ? fieldErrors[0].type : '',
                        );

                        if (fieldErrors && fieldErrors[0]) {
                            setFieldTouched(errorKey);
                        }
                    });
                },
            };
        },
        [
            focusedFieldType,
            getHostedFieldId,
            isCardCodeRequired,
            isCardHolderNameRequired,
            isInstrumentCardCodeRequiredProp,
            isInstrumentCardNumberRequiredProp,
            language,
            method,
            setFieldValue,
            setFieldTouched,
            setFocusedFieldType,
            setSubmitted,
            submitForm,
        ],
    );

    const getHostedStoredCardValidationFieldset: (
        selectedInstrument?: CardInstrument,
    ) => ReactNode = useCallback(
        (selectedInstrument) => {
            const isInstrumentCardNumberRequired = selectedInstrument
                ? isInstrumentCardNumberRequiredProp(selectedInstrument, method)
                : false;
            const isInstrumentCardCodeRequired = selectedInstrument
                ? isInstrumentCardCodeRequiredProp(selectedInstrument, method)
                : false;

            // Info: to generate valid nonce for vaulted instrument with untrusted shipping address, all hosted fields must be rendered
            const shouldRenderHostedFields =
                isInstrumentCardNumberRequired || isInstrumentCardCodeRequired;

            return (
                <HostedCreditCardValidation
                    cardCodeId={
                        isInstrumentCardCodeRequired ? getHostedFieldId('ccCvv') : undefined
                    }
                    cardExpiryId={
                        shouldRenderHostedFields ? getHostedFieldId('ccExpiry') : undefined
                    }
                    cardNumberId={
                        isInstrumentCardNumberRequired ? getHostedFieldId('ccNumber') : undefined
                    }
                    focusedFieldType={focusedFieldType}
                />
            );
        },
        [
            focusedFieldType,
            getHostedFieldId,
            isInstrumentCardCodeRequiredProp,
            isInstrumentCardNumberRequiredProp,
            method,
        ],
    );

    const initializePayment = checkoutService.initializePayment;

    const initializeBigCommercePaymentsCreditCardPayment: CreditCardPaymentMethodProps['initializePayment'] =
        useCallback(
            async (options, selectedInstrument) => {
                const form = isHostedFormEnabled
                    ? await getHostedFormOptions(selectedInstrument)
                    : undefined;

                // A form unmounted by a currency change must not load its fields
                if (mountedCurrencyKeyRef.current !== shopperCurrencyKey) {
                    return checkoutService.getState();
                }

                latestLoadIdRef.current += 1;

                const loadId = latestLoadIdRef.current;

                return initializePayment({
                    ...options,
                    integrations: [createBigCommercePaymentsCreditCardsPaymentStrategy],
                    bigcommerce_payments_creditcards: {
                        form,
                        onLoadComplete: () => {
                            if (loadId === latestLoadIdRef.current) {
                                setIsLoading(false);
                            }
                        },
                    },
                });
            },
            [checkoutService, getHostedFormOptions, initializePayment, shopperCurrencyKey],
        );

    // Info: isHostedFormEnabled is an option in store config which responsible for switching BigCommercePayments Credit Card form
    // rendering between Hosted Form and default BC fields (non-hosted)
    return isHostedFormEnabled ? (
        <LoadingOverlay isLoading={isLoading}>
            <CreditCardPaymentMethodComponent
                key={shopperCurrencyKey}
                {...props}
                cardFieldset={
                    <HostedCreditCardFieldset
                        additionalFields={
                            requireCustomerCode && (
                                <CreditCardCustomerCodeField name="ccCustomerCode" />
                            )
                        }
                        cardCodeId={isCardCodeRequired ? getHostedFieldId('ccCvv') : undefined}
                        cardExpiryId={getHostedFieldId('ccExpiry')}
                        cardNameId={getHostedFieldId('ccName')}
                        cardNumberId={getHostedFieldId('ccNumber')}
                        focusedFieldType={focusedFieldType}
                    />
                }
                cardValidationSchema={getHostedCreditCardValidationSchema({ language })}
                deinitializePayment={checkoutService.deinitializePayment}
                getHostedFormOptions={getHostedFormOptions}
                getStoredCardValidationFieldset={getHostedStoredCardValidationFieldset}
                initialInstrumentId={instrumentIdBeforeRemount}
                initializePayment={initializeBigCommercePaymentsCreditCardPayment}
                storedCardValidationSchema={getHostedInstrumentValidationSchema({
                    language,
                    isCardExpiryRequired: true,
                })}
            />
        </LoadingOverlay>
    ) : (
        <CreditCardPaymentMethodComponent
            key={shopperCurrencyKey}
            {...props}
            deinitializePayment={checkoutService.deinitializePayment}
            initialInstrumentId={instrumentIdBeforeRemount}
            initializePayment={initializeBigCommercePaymentsCreditCardPayment}
        />
    );
};

export default toResolvableComponent<PaymentMethodProps, PaymentMethodResolveId>(
    BigCommercePaymentsCreditCardsPaymentMethod,
    [{ id: 'bigcommerce_payments_creditcards' }],
);
