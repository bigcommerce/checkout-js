import { type DigitalItem, type PhysicalItem } from '@bigcommerce/checkout-sdk';
import React from 'react';

import { TranslatedString } from '@bigcommerce/checkout/locale';

import getOrderSummaryItemImage from './getOrderSummaryItemImage';
import { mapBackorderDetails } from './mapBackorderDetails';
import { type OrderItemType, type OrderSummaryItemOption } from './OrderSummaryItem';

function mapFromPhysical(
    item: PhysicalItem,
    bundleItemsMap?: Map<string | number, Array<PhysicalItem | DigitalItem>>,
    shouldShowBundledDownloadLinks = false,
): OrderItemType {
    const bundledItems = bundleItemsMap?.get(String(item.id));

    const bundledItemsAddedByAttributeIds = bundledItems?.flatMap(({ addedByAttributeId }) =>
        addedByAttributeId ? [addedByAttributeId] : [],
    );

    const options = item.options?.map((option) => {
        if (option.attributeId && bundledItemsAddedByAttributeIds?.includes(option.attributeId)) {
            const bundledItem = bundledItems?.find(
                ({ addedByAttributeId }) => addedByAttributeId === option.attributeId,
            );

            return {
                testId: 'cart-item-product-option',
                content: `${option.name}: ${option.value}`,
                name: `${option.name}:`,
                value: option.value,
                isMainBundledItem: true,
                stockPosition: bundledItem ? mapBackorderDetails(bundledItem) : undefined,
            };
        }

        return {
            testId: 'cart-item-product-option',
            content: `${option.name}: ${option.value}`,
            name: `${option.name}:`,
            value: option.value,
            isMainBundledItem: false,
        };
    });

    const downloadOptions = shouldShowBundledDownloadLinks
        ? getBundledDigitalDownloadOptions(bundledItems)
        : [];

    return {
        id: item.id,
        quantity: item.quantity,
        amount: item.extendedComparisonPrice,
        amountAfterDiscount: item.extendedSalePrice,
        name: item.name,
        image: getOrderSummaryItemImage(item),
        description: item.giftWrapping ? item.giftWrapping.name : undefined,
        productOptions:
            downloadOptions.length > 0 ? [...(options || []), ...downloadOptions] : options,
        ...mapBackorderDetails(item),
    };
}

// A digital pick-list item is not rendered as its own row, so its download link is surfaced on the
// parent item instead.
function getBundledDigitalDownloadOptions(
    bundledItems?: Array<PhysicalItem | DigitalItem>,
): OrderSummaryItemOption[] {
    const downloadPageUrls = new Set<string>();

    (bundledItems ?? []).forEach((bundledItem) => {
        if ('downloadPageUrl' in bundledItem && bundledItem.downloadPageUrl) {
            downloadPageUrls.add(bundledItem.downloadPageUrl);
        }
    });

    return Array.from(downloadPageUrls).map((downloadPageUrl) => ({
        testId: 'cart-item-digital-product-download',
        content: (
            <a href={downloadPageUrl} rel="noopener noreferrer" target="_blank">
                <TranslatedString id="cart.downloads_action" />
            </a>
        ),
    }));
}

export default mapFromPhysical;
