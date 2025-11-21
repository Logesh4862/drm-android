import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Alert,
  ActivityIndicator,
  Platform
} from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import * as Application from 'expo-application';
import { preventScreenCaptureAsync, allowScreenCaptureAsync } from 'expo-screen-capture';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

interface MatFile {
  name: string;
  uri: string;
  size: number;
  dateAdded: string;
}

export default function Index() {
  const [deviceId, setDeviceId] = useState<string>('');
  const [matFiles, setMatFiles] = useState<MatFile[]>([]);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  
  const SECURE_DIR = `${FileSystem.documentDirectory}secure_files/`;

  useEffect(() => {
    initializeApp();
  }, []);

  const initializeApp = async () => {
    try {
      // Get device UUID
      const uuid = await getDeviceId();
      setDeviceId(uuid);
      
      // Enable screenshot prevention
      try {
        await preventScreenCaptureAsync();
      } catch (error) {
        console.log('Screenshot prevention not available on this platform');
      }
      
      // Create secure directory
      const dirInfo = await FileSystem.getInfoAsync(SECURE_DIR);
      if (!dirInfo.exists) {
        await FileSystem.makeDirectoryAsync(SECURE_DIR, { intermediates: true });
      }
      
      // Load existing files
      await loadMatFiles();
    } catch (error) {
      console.error('Initialization error:', error);
    }
  };

  const getDeviceId = async (): Promise<string> => {
    try {
      if (Platform.OS === 'android') {
        const androidId = await Application.getAndroidId();
        return androidId || `android-${Date.now()}`;
      } else if (Platform.OS === 'ios') {
        const iosId = await Application.getIosIdForVendorAsync();
        return iosId || `ios-${Date.now()}`;
      } else {
        // For web/other platforms, use localStorage or generate ID
        if (typeof window !== 'undefined' && window.localStorage) {
          let storedId = window.localStorage.getItem('device_id');
          if (!storedId) {
            storedId = `web-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            window.localStorage.setItem('device_id', storedId);
          }
          return storedId;
        }
        // Fallback for non-web platforms
        return `device-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      }
    } catch (error) {
      console.error('Error getting device ID:', error);
      // Generate a fallback ID
      return `fallback-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }
  };

  const loadMatFiles = async () => {
    try {
      const files = await FileSystem.readDirectoryAsync(SECURE_DIR);
      const matFiles = files.filter(file => file.endsWith('.mat'));
      
      const fileDetails = await Promise.all(
        matFiles.map(async (file) => {
          const fileUri = `${SECURE_DIR}${file}`;
          const info = await FileSystem.getInfoAsync(fileUri);
          return {
            name: file,
            uri: fileUri,
            size: info.size || 0,
            dateAdded: new Date((info as any).modificationTime * 1000).toLocaleString()
          };
        })
      );
      
      setMatFiles(fileDetails);
    } catch (error) {
      console.error('Error loading files:', error);
    }
  };

  const importMatFile = async () => {
    try {
      // Check if we already have a file (only one allowed)
      if (matFiles.length >= 1) {
        Alert.alert(
          'Limit Reached',
          'Only one .mat file can be kept at a time. Please delete the existing file first.',
          [{ text: 'OK' }]
        );
        return;
      }

      setLoading(true);
      
      // For web platform, use different approach
      if (Platform.OS === 'web') {
        // Create file input element
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.mat,application/octet-stream';
        
        input.onchange = async (e: any) => {
          const selectedFile = e.target.files[0];
          if (!selectedFile) {
            setLoading(false);
            return;
          }
          
          // Check if it's a .mat file
          if (!selectedFile.name.endsWith('.mat')) {
            Alert.alert('Invalid File', 'Please select a .mat file');
            setLoading(false);
            return;
          }
          
          try {
            // Read file as base64
            const reader = new FileReader();
            reader.onload = async (event) => {
              try {
                const base64Data = (event.target?.result as string).split(',')[1];
                
                // Save to FileSystem
                const secureUri = `${SECURE_DIR}${selectedFile.name}`;
                await FileSystem.writeAsStringAsync(secureUri, base64Data, {
                  encoding: FileSystem.EncodingType.Base64
                });
                
                Alert.alert('Success', 'File imported successfully');
                await loadMatFiles();
                setLoading(false);
              } catch (error) {
                console.error('Error saving file:', error);
                Alert.alert('Error', 'Failed to save file');
                setLoading(false);
              }
            };
            
            reader.onerror = () => {
              Alert.alert('Error', 'Failed to read file');
              setLoading(false);
            };
            
            reader.readAsDataURL(selectedFile);
          } catch (error) {
            console.error('Error reading file:', error);
            Alert.alert('Error', 'Failed to read file');
            setLoading(false);
          }
        };
        
        input.click();
      } else {
        // Native platform
        const result = await DocumentPicker.getDocumentAsync({
          type: '*/*',
          copyToCacheDirectory: true
        });
        
        if (result.canceled) {
          setLoading(false);
          return;
        }

        const file = result.assets[0];
        
        // Check if it's a .mat file
        if (!file.name.endsWith('.mat')) {
          Alert.alert('Invalid File', 'Please select a .mat file');
          setLoading(false);
          return;
        }
        
        // Copy to secure directory
        const secureUri = `${SECURE_DIR}${file.name}`;
        await FileSystem.copyAsync({
          from: file.uri,
          to: secureUri
        });
        
        Alert.alert('Success', 'File imported successfully');
        await loadMatFiles();
        setLoading(false);
      }
    } catch (error) {
      console.error('Error importing file:', error);
      Alert.alert('Error', 'Failed to import file');
      setLoading(false);
    }
  };

  const deleteMatFile = (file: MatFile) => {
    Alert.alert(
      'Delete File',
      `Are you sure you want to delete "${file.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await FileSystem.deleteAsync(file.uri);
              Alert.alert('Success', 'File deleted successfully');
              await loadMatFiles();
            } catch (error) {
              console.error('Error deleting file:', error);
              Alert.alert('Error', 'Failed to delete file');
            }
          }
        }
      ]
    );
  };

  const openMatFile = (file: MatFile) => {
    router.push({
      pathname: '/decrypt',
      params: {
        fileUri: file.uri,
        fileName: file.name,
        deviceId: deviceId
      }
    });
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  };

  const renderFileItem = ({ item }: { item: MatFile }) => (
    <View style={styles.fileItem}>
      <View style={styles.fileIcon}>
        <Ionicons name="lock-closed" size={24} color="#4A90E2" />
      </View>
      <View style={styles.fileInfo}>
        <Text style={styles.fileName} numberOfLines={1}>{item.name}</Text>
        <Text style={styles.fileDetails}>
          {formatFileSize(item.size)} • {item.dateAdded}
        </Text>
      </View>
      <View style={styles.fileActions}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => openMatFile(item)}
        >
          <Ionicons name="play-circle" size={28} color="#4A90E2" />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => deleteMatFile(item)}
        >
          <Ionicons name="trash" size={24} color="#E74C3C" />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Header with Device ID */}
      <View style={styles.header}>
        <View style={styles.deviceIdContainer}>
          <Ionicons name="phone-portrait" size={20} color="#666" />
          <Text style={styles.deviceIdLabel}>Device ID:</Text>
          <Text style={styles.deviceId} numberOfLines={1}>{deviceId}</Text>
        </View>
      </View>

      {/* File List */}
      <View style={styles.content}>
        <View style={styles.titleContainer}>
          <Text style={styles.title}>Secure Files</Text>
          <Text style={styles.subtitle}>
            {matFiles.length} / 1 file{matFiles.length !== 1 ? 's' : ''}
          </Text>
        </View>

        {matFiles.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="folder-open-outline" size={64} color="#CCC" />
            <Text style={styles.emptyText}>No files yet</Text>
            <Text style={styles.emptySubtext}>Import a .mat file to get started</Text>
          </View>
        ) : (
          <FlatList
            data={matFiles}
            renderItem={renderFileItem}
            keyExtractor={(item) => item.uri}
            contentContainerStyle={styles.listContent}
          />
        )}
      </View>

      {/* Import Button */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[
            styles.importButton,
            (loading || matFiles.length >= 1) && styles.importButtonDisabled
          ]}
          onPress={importMatFile}
          disabled={loading || matFiles.length >= 1}
        >
          {loading ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <>
              <Ionicons name="add-circle" size={24} color="#FFF" />
              <Text style={styles.importButtonText}>Import .mat File</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  header: {
    backgroundColor: '#FFF',
    paddingTop: 50,
    paddingBottom: 16,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  deviceIdContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9F9F9',
    padding: 12,
    borderRadius: 8,
  },
  deviceIdLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginLeft: 8,
  },
  deviceId: {
    fontSize: 14,
    color: '#333',
    marginLeft: 8,
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },
  titleContainer: {
    paddingVertical: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingBottom: 100,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#999',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#BBB',
    marginTop: 8,
  },
  listContent: {
    paddingBottom: 16,
  },
  fileItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  fileIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#E3F2FD',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  fileInfo: {
    flex: 1,
  },
  fileName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  fileDetails: {
    fontSize: 12,
    color: '#999',
  },
  fileActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionButton: {
    padding: 8,
    marginLeft: 8,
  },
  footer: {
    padding: 16,
    backgroundColor: '#FFF',
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
  },
  importButton: {
    backgroundColor: '#4A90E2',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
  },
  importButtonDisabled: {
    backgroundColor: '#CCC',
  },
  importButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
});
