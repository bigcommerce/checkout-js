import { createLanguageService } from '@bigcommerce/checkout-sdk';
import React from 'react';

import { LocaleContext } from '@bigcommerce/checkout/contexts';
import { render, waitFor } from '@bigcommerce/checkout/test-utils';

import DynamicFormFieldType from './DynamicFormFieldType';
import DynamicInput from './DynamicInput';

interface DatePickerProps {
    minDate?: Date;
    maxDate?: Date;
}

const mockDatePicker = jest.fn<void, [DatePickerProps]>();

jest.mock('react-datepicker', () => ({
    __esModule: true,
    default: (props: DatePickerProps) => {
        mockDatePicker(props);

        return null;
    },
}));

describe('DynamicInput date bounds', () => {
    it('limits the date picker to local midnight of the min and max days', async () => {
        render(
            <LocaleContext.Provider
                value={{ date: { inputFormat: 'dd/MM/yyyy' }, language: createLanguageService() }}
            >
                <DynamicInput
                    fieldType={DynamicFormFieldType.DATE}
                    id="field_33"
                    max="2026-12-20"
                    min="2026-12-17"
                />
            </LocaleContext.Provider>,
        );

        await waitFor(() => expect(mockDatePicker).toHaveBeenCalled());

        const [{ minDate, maxDate }] = mockDatePicker.mock.calls[0];

        expect(minDate).toEqual(new Date(2026, 11, 17));
        expect(maxDate).toEqual(new Date(2026, 11, 20));
    });
});
