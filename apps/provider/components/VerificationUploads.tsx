import { useState } from "react";
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import * as ImagePicker from "expo-image-picker";
import { RootState } from "@/store";
import { setCaregiverProfile } from "@/store/caregiverSlice";
import { uploadTooLargeMessage, uploadVerificationDocument, type VerificationDocument } from "@care-connect/shared";

// The three mandatory verification uploads (live selfie, 1-minute intro
// video, government ID). Shared by the signup flow (app/verify.tsx, step 2
// of 2) and Settings, so the capture rules live in one place.

const MAX_VIDEO_SECONDS = 60;

const DOCUMENT_FIELDS: Record<VerificationDocument, "photoUrl" | "videoUrl" | "governmentProofUrl"> = {
  photo: "photoUrl",
  video: "videoUrl",
  governmentProof: "governmentProofUrl",
};

export function useVerificationProgress() {
  const photoUrl = useSelector((state: RootState) => state.caregiver.photoUrl);
  const videoUrl = useSelector((state: RootState) => state.caregiver.videoUrl);
  const governmentProofUrl = useSelector((state: RootState) => state.caregiver.governmentProofUrl);
  const done = [photoUrl, videoUrl, governmentProofUrl].filter(Boolean).length;
  return { photoUrl, videoUrl, governmentProofUrl, done, complete: done === 3 };
}

export default function VerificationUploads() {
  const dispatch = useDispatch();
  const caregiverId = useSelector((state: RootState) => state.caregiver.id);
  const verificationStatus = useSelector((state: RootState) => state.caregiver.verificationStatus);
  const { photoUrl, videoUrl, governmentProofUrl, done } = useVerificationProgress();
  const [uploading, setUploading] = useState<VerificationDocument | null>(null);

  async function ensureCameraPermission(): Promise<boolean> {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync();
    if (!granted) {
      Alert.alert("Camera access needed", "Allow camera access in your phone settings to record your verification photo and video.");
    }
    return granted;
  }

  async function upload(kind: VerificationDocument, asset: ImagePicker.ImagePickerAsset) {
    const tooLarge = uploadTooLargeMessage(kind === "video" ? "video" : "image", asset.fileSize);
    if (tooLarge) {
      Alert.alert("File too large", tooLarge);
      return;
    }
    setUploading(kind);
    try {
      const mimeType = asset.mimeType ?? (asset.type === "video" ? "video/mp4" : "image/jpeg");
      const { url, verificationStatus: newStatus } = await uploadVerificationDocument(caregiverId, kind, asset.uri, mimeType);
      dispatch(setCaregiverProfile({ [DOCUMENT_FIELDS[kind]]: url, verificationStatus: newStatus }));
      if (newStatus === "pending" && verificationStatus !== "pending") {
        Alert.alert("Submitted for review", "All documents received. Our team will review your details and approve your account.");
      }
    } catch (err) {
      console.log(`VerificationUploads: ${kind} upload failed`, err);
      const detail = err instanceof Error ? err.message : String(err);
      Alert.alert("Upload failed", `Please check your connection and try again.\n\n(${detail})`);
    } finally {
      setUploading(null);
    }
  }

  // A live selfie (front camera, no gallery) so the photo is really them.
  async function takePhoto() {
    if (!(await ensureCameraPermission())) return;
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: "images",
      cameraType: ImagePicker.CameraType.front,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled && result.assets[0]) await upload("photo", result.assets[0]);
  }

  // Recorded live too. videoMaxDuration stops the camera at 1 minute, but
  // not every Android camera app honours it, so the duration is re-checked.
  async function recordVideo() {
    if (!(await ensureCameraPermission())) return;
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: "videos",
      cameraType: ImagePicker.CameraType.front,
      videoMaxDuration: MAX_VIDEO_SECONDS,
      videoQuality: ImagePicker.UIImagePickerControllerQualityType.Medium,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    if (asset.duration && asset.duration > (MAX_VIDEO_SECONDS + 1) * 1000) {
      Alert.alert("Video too long", "Please keep your video to 1 minute or less.");
      return;
    }
    await upload("video", asset);
  }

  async function pickGovernmentProof(source: "camera" | "gallery") {
    if (source === "camera" && !(await ensureCameraPermission())) return;
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: "images", quality: 0.8 };
    const result = source === "camera"
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
    if (!result.canceled && result.assets[0]) await upload("governmentProof", result.assets[0]);
  }

  function chooseGovernmentProofSource() {
    Alert.alert("Government proof", "Upload a clear photo of your Aadhaar, PAN, Voter ID, Driving Licence or Passport.", [
      { text: "Take photo", onPress: () => pickGovernmentProof("camera") },
      { text: "Choose from gallery", onPress: () => pickGovernmentProof("gallery") },
      { text: "Cancel", style: "cancel" },
    ]);
  }

  const items = [
    { kind: "photo", title: "1. Your photo", hint: "A live selfie with the front camera. Face clearly visible, good light.", done: !!photoUrl, action: takePhoto, idleLabel: "Take selfie", doneLabel: "✓ Photo uploaded (tap to retake)" },
    { kind: "video", title: "2. 1-minute intro video", hint: "Record up to 1 minute: say your name, where you live, and why you want to be a caregiver.", done: !!videoUrl, action: recordVideo, idleLabel: "Record video", doneLabel: "✓ Video uploaded (tap to re-record)" },
    { kind: "governmentProof", title: "3. Government proof", hint: "Aadhaar, PAN, Voter ID, Driving Licence or Passport. All details must be readable.", done: !!governmentProofUrl, action: chooseGovernmentProofSource, idleLabel: "Upload document", doneLabel: "✓ Document uploaded (tap to replace)" },
  ] as const;

  return (
    <View>
      <Text style={styles.progressText}>{done} of 3 documents uploaded</Text>
      {items.map((item) => (
        <View key={item.kind}>
          <Text style={styles.label}>{item.title} <Text style={styles.required}>*</Text></Text>
          <Text style={styles.hint}>{item.hint}</Text>
          <Pressable accessibilityRole="button"
            style={[styles.uploadButton, item.done && styles.uploadButtonDone, uploading !== null && styles.buttonDisabled]}
            onPress={item.action}
            disabled={uploading !== null}
          >
            {uploading === item.kind ? (
              <ActivityIndicator color={item.done ? "#126B68" : "#FFFFFF"} />
            ) : (
              <Text style={[styles.uploadButtonText, item.done && styles.uploadButtonTextDone]}>
                {item.done ? item.doneLabel : item.idleLabel}
              </Text>
            )}
          </Pressable>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, color: "#526463", marginBottom: 6, marginTop: 16, fontWeight: "600" },
  hint: { fontSize: 13, color: "#526463", marginBottom: 8 },
  progressText: { fontSize: 13, fontWeight: "700", color: "#203333", marginTop: 4 },
  required: { color: "#B3261E" },
  uploadButton: { backgroundColor: "#126B68", paddingVertical: 12, borderRadius: 8, alignItems: "center", marginTop: 8, marginBottom: 6 },
  uploadButtonText: { color: "#FFFFFF", fontSize: 14, fontWeight: "600" },
  uploadButtonDone: { backgroundColor: "#E3F0EE", borderWidth: 1, borderColor: "#126B68" },
  uploadButtonTextDone: { color: "#126B68" },
  buttonDisabled: { opacity: 0.6 },
});
