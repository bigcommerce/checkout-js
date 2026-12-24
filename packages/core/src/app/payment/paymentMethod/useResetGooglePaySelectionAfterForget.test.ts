import { renderHook } from '@testing-library/react';

import useResetGooglePaySelectionAfterForget from './useResetGooglePaySelectionAfterForget';

describe('useResetGooglePaySelectionAfterForget', () => {
    const googlePayId = 'googlepaycheckoutcom';
    const fallbackId = 'credit_card-checkoutcom';

    const renderResetHook = (initial: {
        selectedUniqueId: string;
        hasGooglePayHostedPayment: boolean;
    }) => {
        const onReset = jest.fn();
        const { rerender } = renderHook(
            (props: { selectedUniqueId: string; hasGooglePayHostedPayment: boolean }) =>
                useResetGooglePaySelectionAfterForget(
                    props.selectedUniqueId,
                    props.hasGooglePayHostedPayment,
                    fallbackId,
                    onReset,
                ),
            { initialProps: initial },
        );

        return { onReset, rerender };
    };

    it('falls back to the default once the locked Google Pay hosted payment is forgotten', () => {
        const { onReset, rerender } = renderResetHook({
            selectedUniqueId: googlePayId,
            hasGooglePayHostedPayment: true,
        });

        expect(onReset).not.toHaveBeenCalled();

        // forgetCheckout cleared the Google Pay hosted payment
        rerender({ selectedUniqueId: googlePayId, hasGooglePayHostedPayment: false });

        expect(onReset).toHaveBeenCalledTimes(1);
        expect(onReset).toHaveBeenCalledWith(fallbackId);
    });

    it('does not reset when Google Pay was never backed by a hosted payment (manual selection)', () => {
        const { onReset } = renderResetHook({
            selectedUniqueId: googlePayId,
            hasGooglePayHostedPayment: false,
        });

        expect(onReset).not.toHaveBeenCalled();
    });

    it('does not reset a non-Google-Pay selection', () => {
        const { onReset, rerender } = renderResetHook({
            selectedUniqueId: fallbackId,
            hasGooglePayHostedPayment: false,
        });

        rerender({ selectedUniqueId: fallbackId, hasGooglePayHostedPayment: false });

        expect(onReset).not.toHaveBeenCalled();
    });

    it('releases the lock only once, preserving a later manual Google Pay selection', () => {
        const { onReset, rerender } = renderResetHook({
            selectedUniqueId: googlePayId,
            hasGooglePayHostedPayment: true,
        });

        rerender({ selectedUniqueId: googlePayId, hasGooglePayHostedPayment: false });
        expect(onReset).toHaveBeenCalledTimes(1);

        // Shopper manually re-selects Google Pay afterwards — no hosted payment yet.
        rerender({ selectedUniqueId: googlePayId, hasGooglePayHostedPayment: false });
        expect(onReset).toHaveBeenCalledTimes(1);
    });
});
