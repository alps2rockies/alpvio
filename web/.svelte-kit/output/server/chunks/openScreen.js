import { c as clientIdentifierStore, a as authSecretStore, U as getConfig, b as configStore, V as openView, K as shieldPending } from "./shield.store.js";
import { g as get } from "./index.js";
const openScreen = async (url) => {
  const clientParam = url.searchParams.get("client");
  if (clientParam) {
    clientIdentifierStore.set(clientParam);
  }
  const authSecret = url.searchParams.get("authsecret");
  if (authSecret) authSecretStore.set(authSecret);
  const configRequest = await getConfig({ clientIdentifier: get(clientIdentifierStore) });
  configStore.ps(configRequest.data);
  const [, address] = url.pathname.match(/^\/(gallery|videos|wall|slideshow|shield)\/?$/) ?? [];
  const isView = address === "gallery" || address === "videos" || address === "wall";
  openView(address ? isView ? address : "slideshow" : configRequest.data.openIn);
  if (address === "shield" && !configRequest.data.defaultOnly) shieldPending.set(true);
};
export {
  openScreen as o
};
