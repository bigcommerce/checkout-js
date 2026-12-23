import { createLanguageService, type PaymentMethod } from '@bigcommerce/checkout-sdk';
import React, { type ReactNode } from 'react';

import { FALLBACK_TRANSLATIONS } from '@bigcommerce/checkout/locale';
import { getStoreConfig } from '@bigcommerce/checkout/test-mocks';
import { render, screen } from '@bigcommerce/checkout/test-utils';

import { getPaymentMethod } from '../payment-methods.mock';

import PaymentMethodId from './PaymentMethodId';
import { getPaymentMethodTitle } from './PaymentMethodTitle';

jest.mock('@bigcommerce/checkout/bigcommerce-payments-utils', () => ({
    ...jest.requireActual('@bigcommerce/checkout/bigcommerce-payments-utils'),
    BigCommercePaymentsPayLaterBanner: () => <div data-test="pay-later-banner" />,
    BigCommercePaymentsShopperCurrencySection: ({ method }: { method?: PaymentMethod }) => (
        <div data-test="shopper-currency-section">{method?.id}</div>
    ),
}));

describe('getPaymentMethodTitle()', () => {
    const getTitle = (method: PaymentMethod) =>
        getPaymentMethodTitle(
            createLanguageService({ defaultTranslations: FALLBACK_TRANSLATIONS }),
            'https://cdn.bigcommerce.com',
            getStoreConfig().checkoutSettings,
            'US',
        )(method);

    const renderSubtitle = (method: PaymentMethod) => {
        const { subtitle } = getTitle(method);
        const node: ReactNode =
            subtitle instanceof Function ? subtitle({ methodId: method.id }) : subtitle;

        return render(<>{node}</>);
    };

    it('mounts the shopper currency section from the BigCommercePayments PayPal title', () => {
        renderSubtitle({
            ...getPaymentMethod(),
            id: PaymentMethodId.BigCommercePaymentsPayPal,
            gateway: undefined,
        });

        expect(screen.getByTestId('pay-later-banner')).toBeInTheDocument();
        expect(screen.getByTestId('shopper-currency-section')).toHaveTextContent(
            PaymentMethodId.BigCommercePaymentsPayPal,
        );
    });

    it('does not mount the shopper currency section from other BigCommercePayments titles', () => {
        renderSubtitle({
            ...getPaymentMethod(),
            id: PaymentMethodId.BigCommercePaymentsPayLater,
            gateway: undefined,
        });

        expect(screen.getByTestId('pay-later-banner')).toBeInTheDocument();
        expect(screen.queryByTestId('shopper-currency-section')).not.toBeInTheDocument();
    });
});
