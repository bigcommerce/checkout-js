import { useEffect, useRef } from 'react';

/**
 * After the shopper returns from an unsuccessful off-site Google Pay 3DS
 * redirect, the payment selection is locked to Google Pay while its lingering
 * HOSTED payment is still on the checkout. Once that payment is forgotten (the
 * strategy calls `forgetCheckout`, which clears it from `checkout.payments`),
 * the selection would otherwise stay stuck on Google Pay even though the full
 * method list is shown again.
 *
 * This releases the lock exactly once — falling back to the current default
 * method — so the shopper is no longer stuck on Google Pay. A Google Pay
 * selection the shopper makes themselves afterwards is preserved (PI-5727).
 */
export default function useResetGooglePaySelectionAfterForget(
    selectedUniqueId: string | undefined,
    hasGooglePayHostedPayment: boolean,
    fallbackUniqueId: string | undefined,
    onReset: (fallbackUniqueId: string) => void,
): void {
    const wasLockedToGooglePayRef = useRef(false);

    useEffect(() => {
        const isGooglePaySelected = Boolean(selectedUniqueId?.startsWith('googlepay'));

        if (isGooglePaySelected && hasGooglePayHostedPayment) {
            wasLockedToGooglePayRef.current = true;

            return;
        }

        if (
            wasLockedToGooglePayRef.current &&
            isGooglePaySelected &&
            !hasGooglePayHostedPayment &&
            fallbackUniqueId &&
            fallbackUniqueId !== selectedUniqueId
        ) {
            wasLockedToGooglePayRef.current = false;
            onReset(fallbackUniqueId);
        }
    }, [selectedUniqueId, hasGooglePayHostedPayment, fallbackUniqueId]);
}
