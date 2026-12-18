import { noop } from 'lodash';
import React from 'react';

import { render } from '@bigcommerce/checkout/test-utils';

import CheckoutButton from './CheckoutButton';

describe('CheckoutButton', () => {
    it('initializes button when component is mounted', () => {
        const initialize = jest.fn();
        const onError = jest.fn();

        render(
            <CheckoutButton
                containerId="foobarContainer"
                deinitialize={noop}
                initialize={initialize}
                methodId="foobar"
                onError={onError}
            />,
        );

        expect(initialize).toHaveBeenCalledWith({
            methodId: 'foobar',
            foobar: {
                container: 'foobarContainer',
                onError: expect.any(Function),
            },
        });
    });

    it('reports error from button if component is still mounted', () => {
        const initialize = jest.fn();
        const onError = jest.fn();
        const error = new Error('Something went wrong');

        render(
            <CheckoutButton
                containerId="foobarContainer"
                deinitialize={noop}
                initialize={initialize}
                methodId="foobar"
                onError={onError}
            />,
        );

        initialize.mock.calls[0][0].foobar.onError(error);

        expect(onError).toHaveBeenCalledWith(error);
    });

    it('does not report error from button if component was unmounted while initializing', () => {
        const initialize = jest.fn();
        const onError = jest.fn();

        const { unmount } = render(
            <CheckoutButton
                containerId="foobarContainer"
                deinitialize={noop}
                initialize={initialize}
                methodId="foobar"
                onError={onError}
            />,
        );

        unmount();

        initialize.mock.calls[0][0].foobar.onError(new Error('element does not exist'));

        expect(onError).not.toHaveBeenCalled();
    });

    it('deinitializes button when component unmounts', () => {
        const deinitialize = jest.fn();
        const onError = jest.fn();

        const { unmount } = render(
            <CheckoutButton
                containerId="foobarContainer"
                deinitialize={deinitialize}
                initialize={noop}
                methodId="foobar"
                onError={onError}
            />,
        );

        unmount();

        expect(deinitialize).toHaveBeenCalled();
    });
});
