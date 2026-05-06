import { supabase } from '@/lib/supabase'; // Sesuaikan path dengan file supabase.ts kamu
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Button, Dimensions, Image, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, UrlTile } from "react-native-maps";

const { height } = Dimensions.get("window");

export default function Index() {
  const [image, setImage] = useState<string | null>(null);
  const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [uploading, setUploading] = useState(false);

  const takePhotoAndUpload = async () => {
    try {
      // 1. Minta Izin Kamera & Lokasi bersamaan
      const cameraStatus = await ImagePicker.requestCameraPermissionsAsync();
      const locationStatus = await Location.requestForegroundPermissionsAsync();

      if (cameraStatus.status !== 'granted' || locationStatus.status !== 'granted') {
        Alert.alert('Error', 'Izin kamera dan lokasi diperlukan!');
        return;
      }

      // 2. Ambil Foto
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.5, // Kompres sedikit agar upload lebih cepat
      });

      if (result.canceled) return;

      setUploading(true);
      const imageUri = result.assets[0].uri;
      setImage(imageUri);

      // 3. Ambil Lokasi saat foto diambil
      const currLocation = await Location.getCurrentPositionAsync({});
      const coords = {
        latitude: currLocation.coords.latitude,
        longitude: currLocation.coords.longitude,
      };
      setLocation(coords);

      // 4. Proses Upload ke Supabase Storage (Bucket: 'camera')
      const fileName = `photo-${Date.now()}.jpeg`;
      const formData = new FormData();
      formData.append('file', {
        uri: imageUri,
        name: fileName,
        type: 'image/jpeg',
      } as any);

      const { data: storageData, error: storageError } = await supabase.storage
        .from('images') // Pastikan nama bucket sesuai (di gambar terlihat folder 'camera' di dalam bucket)
        .upload(`camera/${fileName}`, formData);

      if (storageError) throw storageError;

      // 5. Ambil Public URL Gambar
      const { data: { publicUrl } } = supabase.storage
        .from('images')
        .getPublicUrl(`camera/${fileName}`);

      // 6. Simpan ke Tabel Database 'photo'
      const { error: dbError } = await supabase
        .from('Photo') // Nama tabel sesuai gambar kamu
        .insert([
          {
            latitude: coords.latitude.toString(),
            longitude: coords.longitude.toString(),
            image_url: publicUrl,
          },
        ]);

      if (dbError) throw dbError;

      Alert.alert('Success', 'Foto dan Lokasi berhasil disimpan ke Supabase!');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Terjadi kesalahan saat proses upload.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Calvin Yoananda - 00000078317</Text>
      
      <View style={styles.previewContainer}>
        {image ? (
          <Image source={{ uri: image }} style={styles.imagePreview} />
        ) : (
          <View style={[styles.imagePreview, styles.placeholder]}>
            <Text>No image captured</Text>
          </View>
        )}
      </View>

      <View style={styles.mapContainer}>
        {location && (
          <MapView
            style={styles.map}
            initialRegion={{
              latitude: location.latitude,
              longitude: location.longitude,
              latitudeDelta: 0.005,
              longitudeDelta: 0.005,
            }}
          >
            <UrlTile urlTemplate="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" zIndex={-1} />
            <Marker coordinate={location} title="Photo taken here" />
          </MapView>
        )}
      </View>

      <View style={styles.bottomSection}>
        {uploading ? (
          <ActivityIndicator size="large" color="#0000ff" />
        ) : (
          <Button title="TAKE PHOTO & SAVE TO SUPABASE" onPress={takePhotoAndUpload} />
        )}
        {location && (
          <Text style={styles.coordsText}>
            Lat: {location.latitude.toFixed(6)} | Long: {location.longitude.toFixed(6)}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    marginTop: 50,
    marginBottom: 10,
  },
  previewContainer: {
    alignItems: 'center',
    marginVertical: 10,
  },
  imagePreview: {
    width: 200,
    height: 150,
    borderRadius: 10,
    backgroundColor: '#f0f0f0',
  },
  placeholder: {
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ccc',
    borderStyle: 'dashed',
  },
  mapContainer: {
    height: 250,
    width: '90%',
    alignSelf: 'center',
    borderRadius: 15,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#ddd',
  },
  map: {
    flex: 1,
  },
  bottomSection: {
    padding: 20,
    alignItems: 'center',
  },
  coordsText: {
    marginTop: 10,
    fontSize: 12,
    color: '#666',
  },
});