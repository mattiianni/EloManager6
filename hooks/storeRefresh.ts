// Un solo caricamento in corso per provider. Solo le letture automatiche possono
// aggregarsi: dopo un salvataggio serve sempre una lettura iniziata dopo la scrittura.
export function createStoreRefresh() {
    let pending: { url: string; token: string | null; request: Promise<void> } | undefined;

    return (url: string, token: string | null, load: () => Promise<void>, reusePending = false) => {
        if (reusePending && pending?.url === url && pending.token === token) return pending.request;

        const request = load().finally(() => {
            if (pending?.request === request) pending = undefined;
        });
        pending = { url, token, request };
        return request;
    };
}
