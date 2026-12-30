import { type CheckoutService, createCheckoutService } from '@bigcommerce/checkout-sdk';
import userEvent from '@testing-library/user-event';
import React from 'react';

import {
    CheckoutProvider,
    LocaleContext,
    type LocaleContextType,
} from '@bigcommerce/checkout/contexts';
import { createLocaleContext } from '@bigcommerce/checkout/locale';
import { render, screen, waitFor } from '@bigcommerce/checkout/test-utils';

import {
    getCustomItem,
    getDigitalItem,
    getGiftCertificateItem,
    getPhysicalItem,
} from '../cart/lineItem.mock';
import { getStoreConfig } from '../config/config.mock';

import { getOrder } from './orders.mock';
import OrderSummaryItems, {
    type OrderSummaryItemsProps,
    setBackorderDetailsExpanded,
} from './OrderSummaryItems';

describe('OrderSummaryItems', () => {
    let checkoutService: CheckoutService;
    let localeContext: LocaleContextType;

    const renderOrderSummaryItems = (props: OrderSummaryItemsProps) => {
        return render(
            <CheckoutProvider checkoutService={checkoutService}>
                <LocaleContext.Provider value={localeContext}>
                    <OrderSummaryItems {...props} />
                </LocaleContext.Provider>
            </CheckoutProvider>,
        );
    };

    beforeEach(() => {
        checkoutService = createCheckoutService();
        localeContext = createLocaleContext(getStoreConfig());

        jest.spyOn(checkoutService.getState().data, 'getConfig').mockReturnValue({
            ...getStoreConfig(),
            inventorySettings: {
                showQuantityOnBackorder: true,
                showBackorderMessage: true,
                showQuantityOnHand: false,
                showBackorderAvailabilityPrompt: false,
                backorderAvailabilityPrompt: null,
                showDefaultShippingExpectationPrompt: false,
                defaultShippingExpectationPrompt: null,
                shouldDisplayBackorderMessagesOnStorefront: true,
            },
        });
    });

    afterEach(() => {
        // The toggle selection is held in a module-scoped value so it can survive the
        // responsive remount; reset it between tests to avoid leaking state.
        setBackorderDetailsExpanded(false);
    });

    describe('backorder quantity text', () => {
        it('renders backorder details link when items have backorder quantities', () => {
            renderOrderSummaryItems({
                displayLineItemsCount: true,
                items: {
                    customItems: [],
                    physicalItems: [
                        {
                            ...getPhysicalItem(),
                            stockPosition: {
                                quantityBackordered: 3,
                                quantityOnHand: 0,
                                quantityOutOfStock: 0,
                                backorderMessage: null,
                            },
                        },
                    ],
                    digitalItems: [
                        {
                            ...getDigitalItem(),
                            stockPosition: {
                                quantityBackordered: 2,
                                quantityOnHand: 0,
                                quantityOutOfStock: 0,
                                backorderMessage: null,
                            },
                        },
                    ],
                    giftCertificates: [],
                },
            });

            expect(screen.getByTestId('cart-backorder-link')).toBeInTheDocument();
            expect(screen.getByTestId('cart-backorder-link')).toHaveTextContent(
                'Backorder details',
            );
        });

        it('renders backorder details link from physical items only when digital items have no backorders', () => {
            renderOrderSummaryItems({
                displayLineItemsCount: true,
                items: {
                    customItems: [],
                    physicalItems: [
                        {
                            ...getPhysicalItem(),
                            stockPosition: {
                                quantityBackordered: 7,
                                quantityOnHand: 0,
                                quantityOutOfStock: 0,
                                backorderMessage: null,
                            },
                        },
                    ],
                    digitalItems: [getDigitalItem()],
                    giftCertificates: [],
                },
            });

            expect(screen.getByTestId('cart-backorder-link')).toHaveTextContent(
                'Backorder details',
            );
        });

        it('does not render backorder details link when no items have backorder quantities', () => {
            renderOrderSummaryItems({
                displayLineItemsCount: true,
                items: {
                    customItems: [getCustomItem()],
                    physicalItems: [getPhysicalItem()],
                    digitalItems: [getDigitalItem()],
                    giftCertificates: [getGiftCertificateItem()],
                },
            });

            expect(screen.queryByTestId('cart-backorder-link')).not.toBeInTheDocument();
        });

        it('does not render backorder details link when stockPosition is undefined', () => {
            renderOrderSummaryItems({
                displayLineItemsCount: true,
                items: {
                    customItems: [],
                    physicalItems: [
                        {
                            ...getPhysicalItem(),
                            stockPosition: undefined,
                        },
                    ],
                    digitalItems: [],
                    giftCertificates: [],
                },
            });

            expect(screen.queryByTestId('cart-backorder-link')).not.toBeInTheDocument();
        });

        it('does not render backorder details link when quantityBackordered is zero', () => {
            renderOrderSummaryItems({
                displayLineItemsCount: true,
                items: {
                    customItems: [],
                    physicalItems: [
                        {
                            ...getPhysicalItem(),
                            stockPosition: {
                                quantityBackordered: 0,
                                quantityOnHand: 0,
                                quantityOutOfStock: 0,
                                backorderMessage: null,
                            },
                        },
                    ],
                    digitalItems: [],
                    giftCertificates: [],
                },
            });

            expect(screen.queryByTestId('cart-backorder-link')).not.toBeInTheDocument();
        });
    });

    describe('backorder details toggle on mobile and desktop, and persistence', () => {
        const backorderItems = {
            customItems: [],
            physicalItems: [
                {
                    ...getPhysicalItem(),
                    stockPosition: {
                        quantityBackordered: 3,
                        quantityOnHand: 0,
                        quantityOutOfStock: 0,
                        backorderMessage: null,
                    },
                },
            ],
            digitalItems: [],
            giftCertificates: [],
        };

        it('renders the toggle on desktop', () => {
            renderOrderSummaryItems({
                displayLineItemsCount: true,
                items: backorderItems,
            });

            expect(screen.getByTestId('cart-backorder-link')).toBeInTheDocument();
        });

        it('renders the toggle on the mobile cart modal', () => {
            renderOrderSummaryItems({
                displayLineItemsCount: false,
                items: backorderItems,
            });

            expect(screen.getByTestId('cart-backorder-link')).toBeInTheDocument();
            expect(screen.queryByTestId('cart-count-total')).not.toBeInTheDocument();
        });

        it('defaults to off on a fresh mount', () => {
            renderOrderSummaryItems({
                displayLineItemsCount: true,
                items: backorderItems,
            });

            expect(screen.getByRole('switch')).not.toBeChecked();
        });

        it('persists the selection when the component is remounted across the breakpoint', async () => {
            const { unmount } = renderOrderSummaryItems({
                displayLineItemsCount: true,
                items: backorderItems,
            });

            await userEvent.click(screen.getByRole('switch'));

            expect(screen.getByRole('switch')).toBeChecked();

            // Simulate the MobileView breakpoint swap: the current subtree unmounts and a
            // fresh instance (here the mobile variant) mounts in its place.
            unmount();

            renderOrderSummaryItems({
                displayLineItemsCount: false,
                items: backorderItems,
            });

            expect(screen.getByRole('switch')).toBeChecked();
        });
    });

    describe('backorder details for bundle items', () => {
        const bundleProps: OrderSummaryItemsProps = {
            displayLineItemsCount: true,
            items: {
                customItems: [],
                physicalItems: [
                    {
                        ...getPhysicalItem(),
                        id: '666',
                        options: [
                            {
                                name: 'Pick List',
                                nameId: 1,
                                value: 'Bundled Hat',
                                valueId: 3,
                                attributeId: 'attr-picklist',
                            },
                        ],
                    },
                    {
                        ...getPhysicalItem(),
                        id: '777',
                        name: 'Bundled Hat',
                        parentId: '666',
                        addedByAttributeId: 'attr-picklist',
                        stockPosition: {
                            quantityBackordered: 2,
                            quantityOnHand: 3,
                            quantityOutOfStock: 0,
                            backorderMessage: 'Ships in 5 days',
                        },
                    },
                ],
                digitalItems: [],
                giftCertificates: [],
            },
        };

        it('renders the parent item and hides the bundle child as a separate line item', () => {
            renderOrderSummaryItems(bundleProps);

            expect(
                screen.getByRole('heading', { name: `1 x ${getPhysicalItem().name}` }),
            ).toBeInTheDocument();
            expect(
                screen.queryByRole('heading', { name: '1 x Bundled Hat' }),
            ).not.toBeInTheDocument();
        });

        it('shows the bundled child backorder details when the toggle is turned on', async () => {
            renderOrderSummaryItems(bundleProps);

            // Collapsed by default — the backorder line is not mounted yet.
            expect(screen.queryByTestId('cart-item-backorder-qty')).not.toBeInTheDocument();

            await userEvent.click(screen.getByTestId('cart-backorder-link'));

            expect(screen.getByTestId('cart-item-backorder-qty')).toBeInTheDocument();
            expect(screen.getByTestId('cart-item-backorder-message')).toHaveTextContent(
                'Ships in 5 days',
            );
        });
    });

    describe('download links for digital pick list items', () => {
        const EXPERIMENT = 'ORDERS-4358.show_download_links_for_digital_pick_list_items';
        const downloadUrl = '/account.php?action=download_item&data=abc';

        const items: OrderSummaryItemsProps['items'] = {
            customItems: [],
            physicalItems: [{ ...getPhysicalItem(), id: '666', options: [] }],
            digitalItems: [],
            giftCertificates: [],
        };

        const mockConfig = ({
            isCustomCheckout,
            experimentOn,
        }: {
            isCustomCheckout: boolean;
            experimentOn: boolean;
        }) => {
            const config = getStoreConfig();

            jest.spyOn(checkoutService.getState().data, 'getConfig').mockReturnValue({
                ...config,
                checkoutSettings: {
                    ...config.checkoutSettings,
                    isCustomCheckout,
                    features: { ...config.checkoutSettings.features, [EXPERIMENT]: experimentOn },
                },
            });
        };

        beforeEach(() => {
            jest.spyOn(checkoutService.getState().data, 'getOrder').mockReturnValue({
                ...getOrder(),
                bundledItems: {
                    physicalItems: [],
                    digitalItems: [
                        {
                            ...getDigitalItem(),
                            id: '777',
                            parentId: '666',
                            downloadPageUrl: downloadUrl,
                        },
                    ],
                },
            });
        });

        it('shows the download link on the parent item when the experiment is on', () => {
            mockConfig({ isCustomCheckout: false, experimentOn: true });

            renderOrderSummaryItems({ displayLineItemsCount: true, items });

            expect(screen.getByTestId('cart-item-digital-product-download')).toBeInTheDocument();
            expect(screen.getByRole('link', { name: 'Go to Downloads' })).toHaveAttribute(
                'href',
                downloadUrl,
            );
        });

        it('does not show the download link when the experiment is off', () => {
            mockConfig({ isCustomCheckout: false, experimentOn: false });

            renderOrderSummaryItems({ displayLineItemsCount: true, items });

            expect(
                screen.queryByTestId('cart-item-digital-product-download'),
            ).not.toBeInTheDocument();
        });

        it('does not show the download link on a custom checkout even when the experiment is on', () => {
            mockConfig({ isCustomCheckout: true, experimentOn: true });

            renderOrderSummaryItems({ displayLineItemsCount: true, items });

            expect(
                screen.queryByTestId('cart-item-digital-product-download'),
            ).not.toBeInTheDocument();
        });
    });

    describe('when it has 4 line items or less', () => {
        it('renders total count', () => {
            renderOrderSummaryItems({
                displayLineItemsCount: true,
                items: {
                    customItems: [getCustomItem()],
                    physicalItems: [getPhysicalItem()],
                    digitalItems: [getDigitalItem()],
                    giftCertificates: [getGiftCertificateItem()],
                },
            });

            expect(screen.getByTestId('cart-count-total')).toHaveTextContent('5 Items');
        });

        it('renders product list', () => {
            renderOrderSummaryItems({
                displayLineItemsCount: true,
                items: {
                    customItems: [getCustomItem()],
                    physicalItems: [getPhysicalItem()],
                    digitalItems: [getDigitalItem()],
                    giftCertificates: [getGiftCertificateItem()],
                },
            });

            expect(
                screen.getByRole('heading', { name: '1 x Canvas Laundry Cart' }),
            ).toBeInTheDocument();
            expect(
                screen.getByRole('heading', { name: '1 x $100 Gift Certificate' }),
            ).toBeInTheDocument();
            expect(screen.getByRole('heading', { name: '1 x Digital Book' })).toBeInTheDocument();
            expect(screen.getByRole('heading', { name: '2 x Custom item' })).toBeInTheDocument();
        });

        it('does not render actions', () => {
            renderOrderSummaryItems({
                displayLineItemsCount: true,
                items: {
                    customItems: [getCustomItem()],
                    physicalItems: [getPhysicalItem()],
                    digitalItems: [getDigitalItem()],
                    giftCertificates: [getGiftCertificateItem()],
                },
            });

            expect(screen.queryByText('See All')).not.toBeInTheDocument();
        });
    });

    describe('line item ordering', () => {
        it('renders physical items sorted by variantId ascending', () => {
            renderOrderSummaryItems({
                displayLineItemsCount: true,
                items: {
                    customItems: [],
                    physicalItems: [
                        {
                            ...getPhysicalItem(),
                            id: '1',
                            name: 'High Variant Item',
                            variantId: 71,
                        },
                        {
                            ...getPhysicalItem(),
                            id: '2',
                            name: 'Low Variant Item',
                            variantId: 5,
                        },
                    ],
                    digitalItems: [],
                    giftCertificates: [],
                },
            });

            const headings = screen.getAllByRole('heading').map((heading) => heading.textContent);

            expect(headings.indexOf('1 x Low Variant Item')).toBeLessThan(
                headings.indexOf('1 x High Variant Item'),
            );
        });
    });

    describe('when it has 5 line items or more', () => {
        const fiveOrMoreItemsProps: OrderSummaryItemsProps = {
            displayLineItemsCount: true,
            items: {
                customItems: [getCustomItem()],
                physicalItems: [
                    {
                        ...getPhysicalItem(),
                        id: '664',
                    },
                    getPhysicalItem(),
                ],
                digitalItems: [getDigitalItem()],
                giftCertificates: [getGiftCertificateItem()],
            },
        };

        it('renders actions and is collapsed by default', () => {
            const { container } = renderOrderSummaryItems(fiveOrMoreItemsProps);

            expect(screen.getByTestId('cart-count-total')).toHaveTextContent('6 Items');
            expect(screen.getByText('See All')).toBeInTheDocument();
            // eslint-disable-next-line testing-library/no-node-access, testing-library/no-container
            expect(container.querySelectorAll('.productList-item')).toHaveLength(4);
        });

        describe('when action is clicked', () => {
            it('shows the rest of the items', async () => {
                const { container } = renderOrderSummaryItems(fiveOrMoreItemsProps);

                await userEvent.click(screen.getByText('See All'));

                expect(screen.getByText('See Less')).toBeInTheDocument();
                // eslint-disable-next-line testing-library/no-node-access, testing-library/no-container
                expect(container.querySelectorAll('.productList-item')).toHaveLength(5);
            });

            describe('when action is clicked a second time', () => {
                it('collapses line items back', async () => {
                    const { container } = renderOrderSummaryItems(fiveOrMoreItemsProps);

                    await userEvent.click(screen.getByText('See All'));
                    await userEvent.click(screen.getByText('See Less'));

                    expect(screen.getByText('See All')).toBeInTheDocument();
                    expect(screen.queryByText('See Less')).not.toBeInTheDocument();
                    await waitFor(() => {
                        // eslint-disable-next-line testing-library/no-node-access, testing-library/no-container
                        expect(container.querySelectorAll('.productList-item')).toHaveLength(4);
                    });
                });
            });
        });

        describe('line items count is not rendered if flag is passed as false', () => {
            it('does not render line items count', () => {
                renderOrderSummaryItems({
                    displayLineItemsCount: false,
                    items: {
                        customItems: [getCustomItem()],
                        physicalItems: [getPhysicalItem()],
                        digitalItems: [getDigitalItem()],
                        giftCertificates: [getGiftCertificateItem()],
                    },
                });

                expect(screen.queryByTestId('cart-count-total')).not.toBeInTheDocument();
            });
        });
    });
});
