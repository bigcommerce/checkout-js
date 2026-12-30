import React, { type FunctionComponent, useEffect } from 'react';

import { type BigCommercePaymentsFastlaneCardComponentRef } from '../BigCommercePaymentsFastlanePaymentMethod';
import { useBigCommercePaymentsFastlaneInstruments } from '../hooks/useBigCommercePaymentsFastlaneInstruments';

import BigCommercePaymentsFastlaneCreditCardForm from './BigCommercePaymentsFastlaneCreditCardForm';
import BigCommercePaymentsFastlaneInstrumentsForm from './BigCommercePaymentsFastlaneInstrumentsForm';

interface BigCommercePaymentsFastlaneFormProps {
    renderPayPalCardComponent?: BigCommercePaymentsFastlaneCardComponentRef['renderPayPalCardComponent'];
    showPayPalCardSelector?: BigCommercePaymentsFastlaneCardComponentRef['showPayPalCardSelector'];
}

const BigCommercePaymentsFastlaneForm: FunctionComponent<BigCommercePaymentsFastlaneFormProps> = ({
    renderPayPalCardComponent,
    showPayPalCardSelector,
}) => {
    const {
        instruments,
        handleSelectInstrument,
        handleClearSelectedInstrument,
        selectedInstrument,
    } = useBigCommercePaymentsFastlaneInstruments();

    const shouldShowInstrumentsForm = instruments.length > 0;

    // The cards are loaded again when Fastlane starts over in another currency:
    // the token of a card from the previous load must not be submitted
    const isSelectedInstrumentAvailable = instruments.some(
        ({ bigpayToken }) => bigpayToken === selectedInstrument?.bigpayToken,
    );

    useEffect(() => {
        if (isSelectedInstrumentAvailable) {
            return;
        }

        if (instruments.length > 0) {
            handleSelectInstrument(instruments[0]);
        } else if (selectedInstrument) {
            handleClearSelectedInstrument();
        }
    }, [
        instruments,
        isSelectedInstrumentAvailable,
        selectedInstrument,
        handleSelectInstrument,
        handleClearSelectedInstrument,
    ]);

    return (
        <div className="paymentMethod paymentMethod--creditCard">
            {shouldShowInstrumentsForm && (
                <BigCommercePaymentsFastlaneInstrumentsForm
                    handleSelectInstrument={handleSelectInstrument}
                    onChange={showPayPalCardSelector}
                    selectedInstrument={
                        selectedInstrument && isSelectedInstrumentAvailable
                            ? selectedInstrument
                            : instruments[0]
                    }
                />
            )}

            {!shouldShowInstrumentsForm && (
                <BigCommercePaymentsFastlaneCreditCardForm
                    renderPayPalCardComponent={renderPayPalCardComponent}
                />
            )}
        </div>
    );
};

export default BigCommercePaymentsFastlaneForm;
