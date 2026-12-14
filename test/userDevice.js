import chai, { expect } from "chai";
import sinon from "sinon";
import sinonChai from "sinon-chai";
import nock from "nock";
import common from "./common";
import core from "../src/core";
import getClient from "../src/client.js";
import searchResponse from "./mocks/search-response-ok";

chai.use(sinonChai);

module.exports = function () {

    let warnStub;

    beforeEach(() => {
        core._resetUserDeviceWarning();
        warnStub = sinon.stub(console, "warn");
    });

    afterEach(() => {
        warnStub.restore();
        core._resetUserDeviceWarning();
    });

    // performs a search and resolves with the headers the engine received
    function sentHeaders(client) {
        let headers;
        nock(common.endpoint).post("/search").reply(function () {
            headers = this.req.headers;
            return [200, searchResponse];
        });
        return client.search("meat").then(() => headers);
    }

    describe("header", () => {

        it("Exposes the accepted values", () => {
            expect(getClient.userDevices).to.eql({ DESKTOP: "Desktop", MOBILE: "Mobile", UNKNOWN: "Unknown" });
            expect(Loop54.userDevices).to.equal(getClient.userDevices);
        });

        it("Receives and retains userDevice", () => {
            expect(getClient(common.endpoint, null, null, null, "Mobile").userDevice).to.equal("Mobile");
        });

        it("Is sent when set", () => {
            return sentHeaders(getClient(common.endpoint, null, null, null, "Desktop")).then(headers => {
                expect(headers["user-device"]).to.equal("Desktop");
                expect(warnStub).not.to.have.been.called;
            });
        });

        it("Is omitted when not set, so the engine detects the device", () => {
            return sentHeaders(getClient(common.endpoint)).then(headers => {
                expect(headers).not.to.have.property("user-device");
            });
        });

        it("Is omitted when blank", () => {
            return sentHeaders(getClient(common.endpoint, null, null, null, "  ")).then(headers => {
                expect(headers).not.to.have.property("user-device");
                expect(warnStub).not.to.have.been.called;
            });
        });

        it("Is matched case-insensitively and sent in canonical casing", () => {
            return sentHeaders(getClient(common.endpoint, null, null, null, "mOBILE")).then(headers => {
                expect(headers["user-device"]).to.equal("Mobile");
                expect(warnStub).not.to.have.been.called;
            });
        });

        it("Replaces unknown values with Unknown and warns", () => {
            return sentHeaders(getClient(common.endpoint, null, null, null, "Tablet")).then(headers => {
                expect(headers["user-device"]).to.equal("Unknown");
                expect(warnStub).to.have.been.calledOnce;
                expect(warnStub.firstCall.args[0]).to.contain("\"Tablet\"");
            });
        });

        it("Takes precedence over a User-Device header in customHeaders, in any casing", () => {
            const customHeaders = { "User-Device": "Desktop", "USER-DEVICE": "Unknown", foo: "bar" };
            return sentHeaders(getClient(common.endpoint, null, null, customHeaders, "mobile")).then(headers => {
                expect(headers["user-device"]).to.equal("Mobile");
                expect(headers["foo"]).to.equal("bar");
            });
        });

        it("Lets a User-Device header in customHeaders through unchanged when not set", () => {
            const customHeaders = { "User-Device": "Desktop" };
            return sentHeaders(getClient(common.endpoint, null, null, customHeaders)).then(headers => {
                expect(headers["user-device"]).to.equal("Desktop");
            });
        });
    });

    describe("warning rate limit", () => {

        let clock;

        beforeEach(() => {
            clock = sinon.useFakeTimers(Date.now());
        });

        afterEach(() => {
            clock.restore();
        });

        it("Warns at most once per minute and reports suppressed warnings", () => {
            for (let i = 0; i < 50; i++) {
                expect(core.normalizeUserDevice("Tablet" + i)).to.equal("Unknown");
            }
            expect(warnStub).to.have.been.calledOnce;

            clock.tick(59 * 1000);
            core.normalizeUserDevice("Tablet");
            expect(warnStub).to.have.been.calledOnce;

            clock.tick(1000);
            core.normalizeUserDevice("Tablet");
            expect(warnStub).to.have.been.calledTwice;
            expect(warnStub.secondCall.args[0]).to.contain("50 similar warning(s) suppressed");
        });

        it("Does not warn for accepted or blank values", () => {
            ["Desktop", "mobile", "UNKNOWN", "", null, undefined].forEach(core.normalizeUserDevice);
            expect(warnStub).not.to.have.been.called;
        });
    });
}
