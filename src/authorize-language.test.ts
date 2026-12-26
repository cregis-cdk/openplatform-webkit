import { describe, it, expect, vi, afterEach } from 'vitest';
import { CregisCdkWebKit } from './index';

const AUTHORIZE_URL = 'https://auth.example.com/authorize?appId=app-1&appToken=jwt-token';

function openedUrl(openSpy: ReturnType<typeof vi.spyOn>): URL {
    expect(openSpy).toHaveBeenCalledTimes(1);
    return new URL(openSpy.mock.calls[0][0] as string);
}

describe('openAuthorization language', () => {
    let sdk: CregisCdkWebKit | null = null;

    afterEach(() => {
        sdk?.destroy();
        sdk = null;
        vi.restoreAllMocks();
    });

    it('writes the normalized config language into the authorize URL', () => {
        const openSpy = vi.spyOn(window, 'open').mockReturnValue(null);
        sdk = new CregisCdkWebKit({
            container: document.body,
            mode: 'tab',
            language: 'zh-CN',
        });

        void sdk.openAuthorization(AUTHORIZE_URL);

        const url = openedUrl(openSpy);
        expect(url.searchParams.get('language')).toBe('zh');
        expect(url.searchParams.get('sdkUuid')).toBe(sdk.getUUID());
        expect(url.searchParams.get('appId')).toBe('app-1');
        expect(url.searchParams.get('appToken')).toBe('jwt-token');
    });

    it('normalizes en-US to en', () => {
        const openSpy = vi.spyOn(window, 'open').mockReturnValue(null);
        sdk = new CregisCdkWebKit({ container: document.body, mode: 'tab', language: 'en-US' });

        void sdk.openAuthorization(AUTHORIZE_URL);

        expect(openedUrl(openSpy).searchParams.get('language')).toBe('en');
    });

    it('overrides a language already present on the authorizeUrl (server-generated)', () => {
        const openSpy = vi.spyOn(window, 'open').mockReturnValue(null);
        sdk = new CregisCdkWebKit({ container: document.body, mode: 'tab', language: 'en' });

        void sdk.openAuthorization(`${AUTHORIZE_URL}&language=zh`);

        const url = openedUrl(openSpy);
        expect(url.searchParams.getAll('language')).toEqual(['en']);
    });

    it('lets per-call options override the config language', () => {
        const openSpy = vi.spyOn(window, 'open').mockReturnValue(null);
        sdk = new CregisCdkWebKit({ container: document.body, mode: 'tab', language: 'zh' });

        void sdk.openAuthorization(AUTHORIZE_URL, { language: 'en' });

        expect(openedUrl(openSpy).searchParams.get('language')).toBe('en');
    });

    it('leaves the URL untouched when no language is configured', () => {
        const openSpy = vi.spyOn(window, 'open').mockReturnValue(null);
        sdk = new CregisCdkWebKit({ container: document.body, mode: 'tab' });

        void sdk.openAuthorization(AUTHORIZE_URL);

        const url = openedUrl(openSpy);
        expect(url.searchParams.has('language')).toBe(false);
        expect(url.searchParams.get('sdkUuid')).toBe(sdk.getUUID());
    });

    it('ignores unsupported language values', () => {
        const openSpy = vi.spyOn(window, 'open').mockReturnValue(null);
        sdk = new CregisCdkWebKit({ container: document.body, mode: 'tab', language: 'fr-FR' });

        void sdk.openAuthorization(AUTHORIZE_URL);

        expect(openedUrl(openSpy).searchParams.has('language')).toBe(false);
    });
});
