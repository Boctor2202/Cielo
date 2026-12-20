import { Alert, Linking } from "react-native";
import * as ImagePicker from "expo-image-picker";
import type { I18nKey } from "./i18n";

/**
 * Photos from the library or the camera, with a message instead of nothing when it cannot open.
 * The library needs no permission (iOS shows its own picker, which gives the app only the chosen photos):
 * asking for it first, as before, left the button doing nothing for a pilot who had refused access to the photos.
 * The camera does need it: when refused, the pilot is told and offered the Settings.
 */
export async function pickImages(camera: boolean, opts: ImagePicker.ImagePickerOptions, t: (k: I18nKey) => string): Promise<ImagePicker.ImagePickerAsset[] | null> {
  try {
    if (camera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(t("photo.cameraDenied"), undefined, [
          { text: t("common.cancel"), style: "cancel" },
          { text: t("photo.openSettings"), onPress: () => void Linking.openSettings() },
        ]);
        return null;
      }
    }
    const r = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    return r.canceled ? null : r.assets;
  } catch (e) {
    Alert.alert(t("photo.failed"), e instanceof Error ? e.message : undefined);
    return null;
  }
}
