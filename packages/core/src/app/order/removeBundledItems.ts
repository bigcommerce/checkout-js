import { type DigitalItem, type LineItemMap, type PhysicalItem } from '@bigcommerce/checkout-sdk';

// The order API sends `parentId` as a number even though the SDK types it as `string | null`, so
// ids are compared as strings. The wide parameter types keep that conversion meaningful to the
// type checker.
function isSameId(
    parentId: string | number | null | undefined,
    id: string | number | null | undefined,
): boolean {
    return parentId !== undefined && parentId !== null && String(parentId) === String(id);
}

export function buildBundleItemsMapFromOrder(
    lineItems: LineItemMap,
    orderBundledItems: Pick<LineItemMap, 'physicalItems' | 'digitalItems'>,
): {
    nonBundledItems: LineItemMap;
    bundleItemsMap: Map<string | number, Array<PhysicalItem | DigitalItem>>;
} {
    const attributeItemMap = new Map<string, PhysicalItem | DigitalItem>();
    const bundledItemIds = new Set<string>();

    [...orderBundledItems.physicalItems, ...orderBundledItems.digitalItems].forEach((item) => {
        if (item.addedByAttributeId) {
            attributeItemMap.set(item.addedByAttributeId, item);
        }

        bundledItemIds.add(String(item.id));
    });

    const bundleItemsMap = new Map<string | number, Array<PhysicalItem | DigitalItem>>();

    const orderBundledItemsList = [
        ...orderBundledItems.physicalItems,
        ...orderBundledItems.digitalItems,
    ];

    [...lineItems.physicalItems, ...lineItems.digitalItems].forEach((item) => {
        const childrenByAttribute = (item.options ?? []).flatMap((option) => {
            if (!option.attributeId) {
                return [];
            }

            const bundledItem = attributeItemMap.get(option.attributeId);

            return bundledItem ? [bundledItem] : [];
        });

        // Pick list items of the legacy (non-attribute) kind can come back with no option on the
        // parent line item, so they can only be linked to it through their parent id.
        const childrenByParentId = orderBundledItemsList.filter(
            (bundledItem) =>
                isSameId(bundledItem.parentId, item.id) &&
                !childrenByAttribute.includes(bundledItem),
        );

        const children = [...childrenByAttribute, ...childrenByParentId];

        if (children.length > 0) {
            bundleItemsMap.set(String(item.id), children);
        }
    });

    return {
        nonBundledItems: {
            ...lineItems,
            physicalItems: lineItems.physicalItems.filter(
                (item) => !bundledItemIds.has(String(item.id)),
            ),
            digitalItems: lineItems.digitalItems.filter(
                (item) => !bundledItemIds.has(String(item.id)),
            ),
        },
        bundleItemsMap,
    };
}

export function removeBundledItems(lineItems: LineItemMap): LineItemMap {
    return {
        ...lineItems,
        physicalItems: lineItems.physicalItems.filter((item) => typeof item.parentId !== 'string'),
        digitalItems: lineItems.digitalItems.filter((item) => typeof item.parentId !== 'string'),
    };
}

export function getNonBundledItems(
    items: LineItemMap,
    orderBundledItems?: Pick<LineItemMap, 'physicalItems' | 'digitalItems'>,
): {
    nonBundledItems: LineItemMap;
    bundleItemsMap: Map<string | number, Array<PhysicalItem | DigitalItem>>;
} {
    return orderBundledItems
        ? buildBundleItemsMapFromOrder(items, orderBundledItems)
        : removeAndBundleItemsTogether(items);
}

export function removeAndBundleItemsTogether(items: LineItemMap): {
    nonBundledItems: LineItemMap;
    bundleItemsMap: Map<string | number, Array<PhysicalItem | DigitalItem>>;
} {
    const bundleItemsMap = new Map<string | number, Array<PhysicalItem | DigitalItem>>();

    const nonBundledItems = {
        ...items,
        physicalItems: items.physicalItems.filter((item) => {
            if (typeof item.parentId === 'string') {
                const key = item.parentId;
                const existing = bundleItemsMap.get(key);

                bundleItemsMap.set(key, existing ? [...existing, item] : [item]);

                return false;
            }

            return true;
        }),
        digitalItems: items.digitalItems.filter((item) => {
            if (typeof item.parentId === 'string') {
                const key = item.parentId;
                const existing = bundleItemsMap.get(key);

                bundleItemsMap.set(key, existing ? [...existing, item] : [item]);

                return false;
            }

            return true;
        }),
    };

    return {
        nonBundledItems,
        bundleItemsMap,
    };
}
