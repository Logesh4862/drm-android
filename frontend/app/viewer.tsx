import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Dimensions,
  Alert,
  ScrollView
} from 'react-native';
import { Image } from 'expo-image';
import { Video, ResizeMode } from 'expo-av';
import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';

interface FileEntry {
  filename: string;
  content: string; // base64
}

const { width } = Dimensions.get('window');

export default function ViewerScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [currentFile, setCurrentFile] = useState<FileEntry | null>(null);
  const [showList, setShowList] = useState(false);

  useEffect(() => {
    initializeViewer();
    
    // Cleanup when component unmounts
    return () => {
      cleanupTempFiles();
    };
  }, []);

  const initializeViewer = () => {
    try {
      const filesParam = params.files as string;
      const parsedFiles: FileEntry[] = JSON.parse(filesParam);
      setFiles(parsedFiles);
      
      // If single file, show directly. If multiple, show list
      if (parsedFiles.length === 1) {
        setCurrentFile(parsedFiles[0]);
        setShowList(false);
      } else {
        setShowList(true);
      }
    } catch (error) {
      console.error('Error parsing files:', error);
      Alert.alert('Error', 'Failed to load files');
      router.back();
    }
  };

  const cleanupTempFiles = async () => {
    try {
      // Clean up any temporary files created during viewing
      const tempDir = `${FileSystem.cacheDirectory}temp_decrypt/`;
      const dirInfo = await FileSystem.getInfoAsync(tempDir);
      if (dirInfo.exists) {
        await FileSystem.deleteAsync(tempDir, { idempotent: true });
      }
    } catch (error) {
      console.error('Cleanup error:', error);
    }
  };

  const handleBack = () => {
    if (currentFile && !showList && files.length > 1) {
      // Go back to list view
      setCurrentFile(null);
      setShowList(true);
    } else {
      // Go back to main screen
      router.back();
    }
  };

  const selectFile = (file: FileEntry) => {
    setCurrentFile(file);
    setShowList(false);
  };

  const getFileType = (filename: string): string => {
    const ext = filename.split('.').pop()?.toLowerCase();
    
    if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp'].includes(ext || '')) return 'image';
    if (['mp4', 'mov', 'avi', 'mkv', 'webm'].includes(ext || '')) return 'video';
    if (['mp3', 'wav', 'ogg', 'aac', 'm4a'].includes(ext || '')) return 'audio';
    if (['pdf'].includes(ext || '')) return 'pdf';
    if (['txt', 'md', 'json', 'xml'].includes(ext || '')) return 'text';
    if (['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'].includes(ext || '')) return 'document';
    
    return 'unknown';
  };

  const getFileIcon = (filename: string): string => {
    const type = getFileType(filename);
    
    switch (type) {
      case 'image': return 'image';
      case 'video': return 'videocam';
      case 'audio': return 'musical-notes';
      case 'pdf': return 'document-text';
      case 'text': return 'document-text';
      case 'document': return 'document';
      default: return 'document-outline';
    }
  };

  const renderFileList = () => {
    const renderItem = ({ item }: { item: FileEntry }) => (
      <TouchableOpacity
        style={styles.fileListItem}
        onPress={() => selectFile(item)}
      >
        <View style={styles.fileListIcon}>
          <Ionicons name={getFileIcon(item.filename) as any} size={32} color="#4A90E2" />
        </View>
        <View style={styles.fileListInfo}>
          <Text style={styles.fileListName} numberOfLines={1}>
            {item.filename}
          </Text>
          <Text style={styles.fileListType}>
            {getFileType(item.filename).toUpperCase()}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={24} color="#CCC" />
      </TouchableOpacity>
    );

    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={handleBack} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#333" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Decrypted Files</Text>
          <View style={styles.placeholder} />
        </View>

        <FlatList
          data={files}
          renderItem={renderItem}
          keyExtractor={(item, index) => index.toString()}
          contentContainerStyle={styles.listContainer}
        />
      </View>
    );
  };

  const renderFileViewer = () => {
    if (!currentFile) return null;

    const fileType = getFileType(currentFile.filename);
    const base64Data = currentFile.content;

    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={handleBack} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#333" />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {currentFile.filename}
          </Text>
          <View style={styles.placeholder} />
        </View>

        <View style={styles.viewerContent}>
          {fileType === 'image' && (
            <Image
              source={{ uri: `data:image/jpeg;base64,${base64Data}` }}
              style={styles.image}
              contentFit="contain"
            />
          )}

          {fileType === 'video' && (
            <Video
              source={{ uri: `data:video/mp4;base64,${base64Data}` }}
              style={styles.video}
              useNativeControls
              resizeMode={ResizeMode.CONTAIN}
              shouldPlay={false}
            />
          )}

          {fileType === 'audio' && (
            <View style={styles.audioContainer}>
              <Ionicons name="musical-notes" size={64} color="#4A90E2" />
              <Text style={styles.audioTitle}>{currentFile.filename}</Text>
              <Text style={styles.audioHint}>Audio playback coming soon</Text>
            </View>
          )}

          {fileType === 'text' && (
            <ScrollView style={styles.textContainer}>
              <Text style={styles.textContent}>
                {Buffer.from(base64Data, 'base64').toString('utf-8')}
              </Text>
            </ScrollView>
          )}

          {fileType === 'pdf' && (
            <View style={styles.pdfContainer}>
              <Ionicons name="document-text" size={64} color="#4A90E2" />
              <Text style={styles.pdfTitle}>PDF Document</Text>
              <Text style={styles.pdfHint}>
                PDF viewing is not available in this version
              </Text>
            </View>
          )}

          {fileType === 'document' && (
            <View style={styles.documentContainer}>
              <Ionicons name="document" size={64} color="#4A90E2" />
              <Text style={styles.documentTitle}>Document</Text>
              <Text style={styles.documentHint}>
                Document preview not available
              </Text>
            </View>
          )}

          {fileType === 'unknown' && (
            <View style={styles.unknownContainer}>
              <Ionicons name="help-circle" size={64} color="#999" />
              <Text style={styles.unknownTitle}>Unknown File Type</Text>
              <Text style={styles.unknownHint}>
                Cannot preview this file type
              </Text>
            </View>
          )}
        </View>
      </View>
    );
  };

  if (showList) {
    return renderFileList();
  }

  return renderFileViewer();
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 50,
    paddingBottom: 16,
    backgroundColor: '#FFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 8,
  },
  placeholder: {
    width: 40,
  },
  listContainer: {
    padding: 16,
  },
  fileListItem: {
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
  fileListIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#E3F2FD',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  fileListInfo: {
    flex: 1,
  },
  fileListName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  fileListType: {
    fontSize: 12,
    color: '#999',
  },
  viewerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  image: {
    width: width - 32,
    height: '100%',
  },
  video: {
    width: width - 32,
    height: 300,
    backgroundColor: '#000',
  },
  audioContainer: {
    alignItems: 'center',
    padding: 32,
  },
  audioTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginTop: 16,
    textAlign: 'center',
  },
  audioHint: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
  },
  textContainer: {
    flex: 1,
    width: '100%',
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
  },
  textContent: {
    fontSize: 14,
    color: '#333',
    lineHeight: 20,
  },
  pdfContainer: {
    alignItems: 'center',
    padding: 32,
  },
  pdfTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginTop: 16,
  },
  pdfHint: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
    textAlign: 'center',
  },
  documentContainer: {
    alignItems: 'center',
    padding: 32,
  },
  documentTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginTop: 16,
  },
  documentHint: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
    textAlign: 'center',
  },
  unknownContainer: {
    alignItems: 'center',
    padding: 32,
  },
  unknownTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginTop: 16,
  },
  unknownHint: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
    textAlign: 'center',
  },
});