import {
  AsyncIf,
  AsyncSelect,
  AutoFill,
  CopyButton,
  HistoryLivePatch,
  InjectorGenerator,
  InputToParams,
  InteractiveList,
  LoadingSpinner,
  LogoutButton,
  PostListener,
  BarcodePost,
  ProxyStore,
  RowOpenDialog,
  SyncedHref,
} from "./components/index.js";

export const commonComponents = () => {
  console.log(
    "loading common components post-listener, async-if, async-tag,row-open-dialog",
  );
  new AsyncIf();
  new AsyncSelect();
  new AutoFill();
  new InjectorGenerator();
  new PostListener();
  new LogoutButton();
  new ProxyStore();
  new RowOpenDialog();
  new LoadingSpinner();
};

export const inputComponents = () => {
  console.log(
    "loading input components: history-live-patch, input-to-params, prefilled-input, barcode-post,",
  );
  new HistoryLivePatch();
  new InputToParams();
  new SyncedHref();
  new BarcodePost();
};

export const customComponents = () => {
  console.log("loading custom components: copy-button, interactive-list");
  new InteractiveList();
  new CopyButton();
};
