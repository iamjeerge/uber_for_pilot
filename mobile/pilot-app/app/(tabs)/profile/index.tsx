import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
  TextInput,
} from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { getCertifications, uploadCertification } from '../../../src/api/pilots';
import { useAuthStore } from '../../../src/store/authStore';
import { logout } from '../../../src/api/auth';
import type { Certification } from '../../../src/types';

export default function ProfileScreen() {
  const user = useAuthStore((s) => s.user);
  const signOut = useAuthStore((s) => s.signOut);
  const pilotId = user?.id ?? '';
  const [certModalVisible, setCertModalVisible] = useState(false);

  const { data: certifications, isLoading, refetch } = useQuery({
    queryKey: ['certifications', pilotId],
    queryFn: () => getCertifications(pilotId),
    enabled: !!pilotId,
  });

  async function handleLogout() {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await logout();
          signOut();
          router.replace('/(auth)/login');
        },
      },
    ]);
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{user?.full_name?.charAt(0).toUpperCase() ?? 'P'}</Text>
        </View>
        <Text style={styles.name}>{user?.full_name}</Text>
        <Text style={styles.email}>{user?.email}</Text>
        {user?.license_number && (
          <View style={styles.licenseBadge}>
            <Text style={styles.licenseText}>License: {user.license_number}</Text>
          </View>
        )}
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Certifications</Text>
          <TouchableOpacity style={styles.addBtn} onPress={() => setCertModalVisible(true)}>
            <Text style={styles.addBtnText}>+ Upload</Text>
          </TouchableOpacity>
        </View>

        {isLoading ? (
          <ActivityIndicator color="#3b82f6" />
        ) : certifications && certifications.length > 0 ? (
          certifications.map((cert) => <CertificationRow key={cert.id} cert={cert} />)
        ) : (
          <Text style={styles.emptyText}>No certifications uploaded</Text>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Fleet</Text>
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/(tabs)/profile/drones')}>
          <Text style={styles.navItemText}>🚁 My Drones</Text>
          <Text style={styles.navArrow}>›</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
        <Text style={styles.logoutText}>Sign Out</Text>
      </TouchableOpacity>

      <CertUploadModal
        visible={certModalVisible}
        pilotId={pilotId}
        onClose={() => setCertModalVisible(false)}
        onSuccess={() => { setCertModalVisible(false); refetch(); }}
      />
    </ScrollView>
  );
}

function CertificationRow({ cert }: { cert: Certification }) {
  const isExpired = cert.expiry_date && new Date(cert.expiry_date) < new Date();
  const expiresInDays = cert.expiry_date
    ? Math.ceil((new Date(cert.expiry_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null;
  const expiringSoon = expiresInDays !== null && expiresInDays <= 30 && expiresInDays > 0;

  return (
    <View style={styles.certRow}>
      <View style={styles.certInfo}>
        <Text style={styles.certName}>{cert.name}</Text>
        <Text style={styles.certAuthority}>{cert.issuing_authority}</Text>
        {cert.expiry_date && (
          <Text style={[styles.certExpiry, isExpired && styles.expired, expiringSoon && styles.expiringSoon]}>
            {isExpired ? '⚠️ Expired' : expiringSoon ? `⚠️ Expires in ${expiresInDays} days` : `✓ Expires ${new Date(cert.expiry_date).toLocaleDateString()}`}
          </Text>
        )}
      </View>
      <View style={[styles.certStatus, { backgroundColor: isExpired ? '#ef444420' : '#22c55e20' }]}>
        <Text style={{ color: isExpired ? '#ef4444' : '#22c55e', fontSize: 11, fontWeight: '700' }}>
          {isExpired ? 'EXPIRED' : 'VALID'}
        </Text>
      </View>
    </View>
  );
}

function CertUploadModal({ visible, pilotId, onClose, onSuccess }: {
  visible: boolean; pilotId: string; onClose: () => void; onSuccess: () => void;
}) {
  const [name, setName] = useState('');
  const [authority, setAuthority] = useState('');
  const [issuedDate, setIssuedDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [uploading, setUploading] = useState(false);

  async function handleUpload() {
    if (!name || !authority || !issuedDate) {
      Alert.alert('Required', 'Please fill name, issuing authority, and issued date.');
      return;
    }

    Alert.alert('Select File', 'Choose upload method', [
      {
        text: 'Camera',
        onPress: async () => {
          const result = await ImagePicker.launchCameraAsync({ quality: 0.8 });
          if (!result.canceled) await doUpload(result.assets[0].uri, result.assets[0].mimeType ?? 'image/jpeg', `cert_${Date.now()}.jpg`);
        },
      },
      {
        text: 'Photo Library',
        onPress: async () => {
          const result = await ImagePicker.launchImageLibraryAsync({ quality: 0.8 });
          if (!result.canceled) await doUpload(result.assets[0].uri, result.assets[0].mimeType ?? 'image/jpeg', `cert_${Date.now()}.jpg`);
        },
      },
      {
        text: 'Document',
        onPress: async () => {
          const result = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'] });
          if (!result.canceled) await doUpload(result.assets[0].uri, result.assets[0].mimeType ?? 'application/pdf', result.assets[0].name);
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  async function doUpload(uri: string, mimeType: string, fileName: string) {
    setUploading(true);
    try {
      await uploadCertification(pilotId, uri, mimeType, fileName, {
        name,
        issuing_authority: authority,
        issued_date: issuedDate,
        expiry_date: expiryDate || undefined,
      });
      onSuccess();
    } catch {
      Alert.alert('Error', 'Failed to upload certification.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View style={styles.modal}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>Upload Certification</Text>
          <TouchableOpacity onPress={onClose}><Text style={styles.modalClose}>✕</Text></TouchableOpacity>
        </View>
        <ScrollView style={styles.modalContent}>
          <FormField label="Certification Name *" value={name} onChange={setName} placeholder="e.g. FAA Part 107" />
          <FormField label="Issuing Authority *" value={authority} onChange={setAuthority} placeholder="e.g. FAA" />
          <FormField label="Issue Date * (YYYY-MM-DD)" value={issuedDate} onChange={setIssuedDate} placeholder="2024-01-15" />
          <FormField label="Expiry Date (YYYY-MM-DD)" value={expiryDate} onChange={setExpiryDate} placeholder="2026-01-15" />
          <TouchableOpacity
            style={[styles.uploadBtn, uploading && { opacity: 0.6 }]}
            onPress={handleUpload}
            disabled={uploading}
          >
            {uploading ? <ActivityIndicator color="#fff" /> : <Text style={styles.uploadBtnText}>Select & Upload</Text>}
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  );
}

function FormField({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={styles.formLabel}>{label}</Text>
      <TextInput
        style={styles.formInput}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor="#475569"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  content: { padding: 20, paddingBottom: 40 },
  profileCard: { backgroundColor: '#1e293b', borderRadius: 16, padding: 24, alignItems: 'center', marginBottom: 20 },
  avatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#3b82f6', justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  avatarText: { fontSize: 32, fontWeight: '700', color: '#fff' },
  name: { fontSize: 22, fontWeight: '700', color: '#f8fafc', marginBottom: 4 },
  email: { fontSize: 14, color: '#64748b', marginBottom: 8 },
  licenseBadge: { backgroundColor: '#334155', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 4 },
  licenseText: { fontSize: 12, color: '#94a3b8', fontWeight: '600' },
  section: { backgroundColor: '#1e293b', borderRadius: 12, padding: 16, marginBottom: 16 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: '#f8fafc', textTransform: 'uppercase', letterSpacing: 0.5 },
  addBtn: { backgroundColor: '#3b82f620', borderColor: '#3b82f6', borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 4 },
  addBtnText: { color: '#3b82f6', fontSize: 13, fontWeight: '600' },
  certRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderColor: '#334155' },
  certInfo: { flex: 1, marginRight: 12 },
  certName: { fontSize: 15, fontWeight: '600', color: '#f8fafc', marginBottom: 2 },
  certAuthority: { fontSize: 13, color: '#64748b', marginBottom: 2 },
  certExpiry: { fontSize: 12, color: '#22c55e' },
  expired: { color: '#ef4444' },
  expiringSoon: { color: '#f59e0b' },
  certStatus: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
  emptyText: { color: '#475569', fontSize: 14, textAlign: 'center', paddingVertical: 16 },
  navItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12 },
  navItemText: { fontSize: 15, color: '#cbd5e1' },
  navArrow: { fontSize: 20, color: '#475569' },
  logoutBtn: { backgroundColor: '#ef444420', borderColor: '#ef4444', borderWidth: 1, borderRadius: 12, padding: 16, alignItems: 'center', marginTop: 8 },
  logoutText: { color: '#ef4444', fontSize: 16, fontWeight: '700' },
  modal: { flex: 1, backgroundColor: '#0f172a' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderColor: '#1e293b' },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#f8fafc' },
  modalClose: { fontSize: 20, color: '#64748b', padding: 4 },
  modalContent: { padding: 20 },
  formLabel: { fontSize: 13, fontWeight: '600', color: '#94a3b8', marginBottom: 6 },
  formInput: { backgroundColor: '#1e293b', borderRadius: 10, padding: 14, fontSize: 15, color: '#f8fafc', borderWidth: 1, borderColor: '#334155', marginBottom: 4 },
  uploadBtn: { backgroundColor: '#3b82f6', borderRadius: 12, padding: 16, alignItems: 'center', marginTop: 8 },
  uploadBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
