import getClient from './client';

/**
 * Used for communicating with a Loop54 engine
 */
globalThis.Loop54 = (function () {
    return { getClient, userDevices: getClient.userDevices };
})();
