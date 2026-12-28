import { join } from "node:path";
import { Main } from "@freelensapp/extensions";
import { CATALOG_SOURCE, KUBECONFIG_CHANNEL } from "../common/kubeconfig/messages";
import { KubeconfigEntries } from "./kubeconfig/entries";
import { KubeconfigIpc, kubeconfigHandlerOf } from "./kubeconfig/ipc";
import { chooseFile, writeChosenFile } from "./kubeconfig/save-file";
import { readKubeconfigOf } from "./kubeconfig/secret-read";
import { handleVisits } from "./visits";

export default class CapiMain extends Main.LensExtension {
  protected onActivate(): void {
    const entries = new KubeconfigEntries({
      folder: async () => join(await this.getExtensionFileFolder(), "kubeconfigs"),
      clusters: () => Main.Catalog.getAllClusters(),
    });

    // The channel is there before the folder was read: a message that comes meanwhile waits for it.
    KubeconfigIpc.createInstance(this).handle(
      KUBECONFIG_CHANNEL,
      kubeconfigHandlerOf({
        entries,
        started: entries.start(),
        readSecret: readKubeconfigOf,
        chooseFile,
        writeFile: writeChosenFile,
        hasCluster: (id) => Main.Catalog.getClusterById(id) !== undefined,
        navigate: (path) => Main.Navigation.navigate(path),
      }),
    );
    this.addCatalogSource(CATALOG_SOURCE, entries.source);
    handleVisits(this);
  }

  // The host leaves the source of an extension that stops (H2), and takes its channels away by itself.
  protected onDeactivate(): void {
    this.removeCatalogSource(CATALOG_SOURCE);
  }
}
