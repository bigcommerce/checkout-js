import {
    type DigitalItem,
    type LineItemOption,
    type PhysicalItem,
} from '@bigcommerce/checkout-sdk';

import { getDigitalItem, getPhysicalItem } from '../cart/lineItem.mock';

import mapFromPhysical from './mapFromPhysical';

describe('mapFromPhysical()', () => {
    describe('without bundleItemsMap', () => {
        it('maps basic item fields', () => {
            const item = getPhysicalItem();
            const result = mapFromPhysical(item);

            expect(result.id).toBe(item.id);
            expect(result.name).toBe(item.name);
            expect(result.quantity).toBe(item.quantity);
        });

        it('formats options with colon separator', () => {
            const item = getPhysicalItem();
            const result = mapFromPhysical(item);

            expect(result.productOptions![0].content).toBe('n: v');
        });

        it('returns no bundledItems', () => {
            const result = mapFromPhysical(getPhysicalItem());

            expect(result.bundledItems).toBeUndefined();
        });
    });

    describe('with bundleItemsMap', () => {
        it('formats options with colon separator', () => {
            const item = {
                ...getPhysicalItem(),
                options: [
                    {
                        name: 'Color',
                        nameId: 10,
                        value: 'Red',
                        valueId: 1,
                        attributeId: 'attr-color',
                    },
                ] as LineItemOption[],
            };
            const result = mapFromPhysical(item);

            expect(result.productOptions![0].content).toBe('Color: Red');
        });

        it('marks pick-list option as isMainBundledItem true and keeps all options', () => {
            const child = {
                ...getPhysicalItem(),
                id: '777',
                parentId: '666',
                addedByAttributeId: 'attr-picklist',
            } as unknown as PhysicalItem;

            const parent = {
                ...getPhysicalItem(),
                id: '666',
                options: [
                    {
                        name: 'Color',
                        nameId: 10,
                        value: 'Blue',
                        valueId: 1,
                        attributeId: 'attr-color',
                    },
                    {
                        name: 'Pick List',
                        nameId: 11,
                        value: 'Item A',
                        valueId: 2,
                        attributeId: 'attr-picklist',
                    },
                ] as LineItemOption[],
            };

            const bundleItemsMap = new Map<string | number, PhysicalItem[]>([['666', [child]]]);

            const result = mapFromPhysical(parent, bundleItemsMap);

            expect(result.productOptions).toHaveLength(2);

            const colorOption = result.productOptions!.find((o) => o.name === 'Color:');
            const pickListOption = result.productOptions!.find((o) => o.name === 'Pick List:');

            expect(colorOption?.isMainBundledItem).toBe(false);
            expect(pickListOption?.isMainBundledItem).toBe(true);
        });

        it('attaches stockPosition to the pick-list option from the bundled child', () => {
            const child = {
                ...getPhysicalItem(),
                id: '777',
                name: 'Bundled Product',
                parentId: '666',
                addedByAttributeId: 'attr-picklist',
                stockPosition: {
                    quantityBackordered: 1,
                    quantityOnHand: 4,
                    quantityOutOfStock: 0,
                    backorderMessage: 'Available soon',
                },
            } as unknown as PhysicalItem;

            const parent = {
                ...getPhysicalItem(),
                id: '666',
                options: [
                    {
                        name: 'Pick List',
                        nameId: 11,
                        value: 'Item A',
                        valueId: 2,
                        attributeId: 'attr-picklist',
                    },
                ] as LineItemOption[],
            };

            const bundleItemsMap = new Map<string | number, PhysicalItem[]>([['666', [child]]]);

            const result = mapFromPhysical(parent, bundleItemsMap);
            const pickListOption = result.productOptions!.find((o) => o.name === 'Pick List:');

            expect(pickListOption?.isMainBundledItem).toBe(true);
            expect(pickListOption?.stockPosition?.quantityBackordered).toBe(1);
            expect(pickListOption?.stockPosition?.quantityOnHand).toBe(4);
            expect(pickListOption?.stockPosition?.backorderMessage).toBe('Available soon');
        });

        it('preserves options without attributeId as isMainBundledItem false', () => {
            const child = {
                ...getPhysicalItem(),
                id: '777',
                parentId: '666',
                addedByAttributeId: 'attr-picklist',
            } as unknown as PhysicalItem;

            const parent = {
                ...getPhysicalItem(),
                id: '666',
                options: [
                    { name: 'Size', nameId: 10, value: 'Large', valueId: 1 },
                ] as LineItemOption[],
            };

            const bundleItemsMap = new Map<string | number, PhysicalItem[]>([['666', [child]]]);

            const result = mapFromPhysical(parent, bundleItemsMap);

            expect(result.productOptions).toHaveLength(1);
            expect(result.productOptions![0].isMainBundledItem).toBe(false);
        });

        it('returns no bundledItems when the item has no children', () => {
            const result = mapFromPhysical(getPhysicalItem(), new Map());

            expect(result.bundledItems).toBeUndefined();
        });
    });

    describe('with digital bundled items', () => {
        const parent = {
            ...getPhysicalItem(),
            id: '666',
            options: [
                {
                    name: 'Digital extras',
                    nameId: 11,
                    value: 'Digital Guide',
                    valueId: 2,
                    attributeId: 'attr-picklist',
                },
            ] as LineItemOption[],
        };

        const getDigitalChild = (downloadPageUrl?: string): DigitalItem =>
            ({
                ...getDigitalItem(),
                id: '777',
                parentId: '666',
                addedByAttributeId: 'attr-picklist',
                downloadPageUrl,
            }) as unknown as DigitalItem;

        it('does not add a download link option when the experiment is off', () => {
            const bundleItemsMap = new Map([
                ['666', [getDigitalChild('/account.php?action=download_item&data=abc')]],
            ]);

            const result = mapFromPhysical(parent, bundleItemsMap, false);

            expect(result.productOptions).toHaveLength(1);
            expect(result.productOptions![0].testId).toBe('cart-item-product-option');
        });

        it('does not add a download link option by default', () => {
            const bundleItemsMap = new Map([
                ['666', [getDigitalChild('/account.php?action=download_item&data=abc')]],
            ]);

            const result = mapFromPhysical(parent, bundleItemsMap);

            expect(result.productOptions).toHaveLength(1);
        });

        it('adds a download link option when the digital child has a download page url', () => {
            const bundleItemsMap = new Map([
                ['666', [getDigitalChild('/account.php?action=download_item&data=abc')]],
            ]);

            const result = mapFromPhysical(parent, bundleItemsMap, true);

            expect(result.productOptions).toHaveLength(2);
            expect(result.productOptions![0].isMainBundledItem).toBe(true);
            expect(result.productOptions![1].testId).toBe('cart-item-digital-product-download');
        });

        it('does not add a download link option when the digital child has no download page url', () => {
            const bundleItemsMap = new Map([['666', [getDigitalChild(undefined)]]]);

            const result = mapFromPhysical(parent, bundleItemsMap, true);

            expect(result.productOptions).toHaveLength(1);
        });

        it('does not add a download link option for physical children', () => {
            const child = {
                ...getPhysicalItem(),
                id: '778',
                parentId: '666',
                addedByAttributeId: 'attr-picklist',
            } as unknown as PhysicalItem;

            const result = mapFromPhysical(parent, new Map([['666', [child]]]), true);

            expect(result.productOptions).toHaveLength(1);
        });

        it('adds a single link when children share the same download page url', () => {
            const url = '/account.php?action=download_item&data=abc';
            const bundleItemsMap = new Map([['666', [getDigitalChild(url), getDigitalChild(url)]]]);

            const result = mapFromPhysical(parent, bundleItemsMap, true);

            expect(
                result.productOptions!.filter(
                    (option) => option.testId === 'cart-item-digital-product-download',
                ),
            ).toHaveLength(1);
        });
    });
});
