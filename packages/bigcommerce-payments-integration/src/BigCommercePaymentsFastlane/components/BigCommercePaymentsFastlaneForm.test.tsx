import {
    type CardInstrument,
    type CheckoutSelectors,
    type CheckoutService,
    createCheckoutService,
} from '@bigcommerce/checkout-sdk';
import '@testing-library/jest-dom';
import { configure } from '@testing-library/react';
import { Formik } from 'formik';
import { noop } from 'lodash';
import React, { type FunctionComponent } from 'react';

import {
    CheckoutContext,
    PaymentFormContext,
    type PaymentFormService,
} from '@bigcommerce/checkout/contexts';
import { getCardInstrument, getPaymentFormServiceMock } from '@bigcommerce/checkout/test-mocks';
import { render, screen } from '@bigcommerce/checkout/test-utils';

import BigCommercePaymentsFastlaneForm from './BigCommercePaymentsFastlaneForm';

configure({
    testIdAttribute: 'data-test',
});

describe('BigCommercePaymentsFastlaneForm', () => {
    let BigCommercePaymentsFastlaneFormMock: FunctionComponent;
    let checkoutService: CheckoutService;
    let checkoutState: CheckoutSelectors;
    let paymentForm: PaymentFormService;

    beforeEach(() => {
        checkoutService = createCheckoutService();
        checkoutState = checkoutService.getState();
        paymentForm = getPaymentFormServiceMock();

        jest.spyOn(checkoutState.data, 'getPaymentProviderCustomer').mockReturnValue({});

        BigCommercePaymentsFastlaneFormMock = () => (
            <CheckoutContext.Provider value={{ checkoutService, checkoutState }}>
                <PaymentFormContext.Provider value={{ paymentForm }}>
                    <Formik initialValues={{}} onSubmit={noop}>
                        <BigCommercePaymentsFastlaneForm />
                    </Formik>
                </PaymentFormContext.Provider>
            </CheckoutContext.Provider>
        );
    });

    afterAll(() => {
        jest.clearAllMocks();
    });

    it('shows bigcommerce payments instruments form', () => {
        jest.spyOn(checkoutState.data, 'getPaymentProviderCustomer').mockReturnValue({
            instruments: [getCardInstrument()],
        });

        render(<BigCommercePaymentsFastlaneFormMock />);

        expect(
            screen.getByTestId('big-commerce-payments-fastlane-instrument-form'),
        ).toBeInTheDocument();
    });

    it('shows bigcommerce payments fastlane credit card form if customer does not have any instrument', () => {
        render(<BigCommercePaymentsFastlaneFormMock />);

        expect(
            screen.getByTestId('big-commerce-payments-fastlane-cc-form-container'),
        ).toBeInTheDocument();
    });

    describe('when the cards are loaded again', () => {
        const oldInstrument = { ...getCardInstrument(), bigpayToken: 'old-token', last4: '1111' };
        const newInstrument = { ...getCardInstrument(), bigpayToken: 'new-token', last4: '2222' };

        const mockInstruments = (instruments: CardInstrument[]) =>
            jest
                .spyOn(checkoutState.data, 'getPaymentProviderCustomer')
                .mockReturnValue({ instruments });

        it('selects the new card instead of the one from the previous load', () => {
            mockInstruments([oldInstrument]);

            const view = render(<BigCommercePaymentsFastlaneFormMock />);

            expect(paymentForm.setFieldValue).toHaveBeenLastCalledWith('instrumentId', 'old-token');

            mockInstruments([newInstrument]);
            view.rerender(<BigCommercePaymentsFastlaneFormMock />);

            expect(paymentForm.setFieldValue).toHaveBeenLastCalledWith('instrumentId', 'new-token');
            expect(screen.getByTestId('big-commerce-fastlane-instrument-last4')).toHaveTextContent(
                '2222',
            );
        });

        it('clears the selected card when there are no cards any more', () => {
            mockInstruments([oldInstrument]);

            const view = render(<BigCommercePaymentsFastlaneFormMock />);

            mockInstruments([]);
            view.rerender(<BigCommercePaymentsFastlaneFormMock />);

            expect(paymentForm.setFieldValue).toHaveBeenLastCalledWith('instrumentId', '');
            expect(
                screen.getByTestId('big-commerce-payments-fastlane-cc-form-container'),
            ).toBeInTheDocument();
        });
    });
});
