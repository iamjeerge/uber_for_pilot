import React, { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getDrones, addDrone } from '../../../src/api/pilots';
import { useAuthStore } from '../../../src/store/authStore';
import type { Drone } from '../../../src/types';

export default function DroneFleetScreen() {
  const user = useAuthStore((s) => s.user);
  const pilotId = user?.id ?? '';
  const queryClient = useQueryClient();
  const [modalVisible, setModalVisible] = useState(false);
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [serial, setSerial] = useState('');
  const [regNumber, setRegNumber] = useState('');

  const { data: drones, isLoading } = useQuery({
    queryKey: ['drones', pilotId],
    queryFn: () => getDrones(pilotId),
    enabled: !!pilotId,
  });

  const addMutation = useMutation({
    mutationFn: () => addDrone(pilotId, { make, model, serial_number: serial, registration_number: regNumber || undefined, status: 'active' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['drones', pilotId] });
      setModalVisible(false);
      setMake(''); setModel(''); setSerial(''); setRegNumber('');
      Alert.alert('Success', 'Drone added successfully.');
    },
    onError: () => Alert.alert('Error', 'Failed to add drone.'),
  });

  function handleAdd() {
    if (!make || !model || !serial) {
      Alert.alert('Required', 'Please fill make, model, and serial number.');
      return;
    }
    addMutation.mutate();
  }

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.addBtn} onPress={() => setModalVisible(true)}>
        <Text style={styles.addBtnText}>+ Add Drone</Text>
      </TouchableOpacity>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#3b82f6" />
        </View>
      ) : (
        <FlatList
          data={drones}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => <DroneCard drone={item} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyIcon}>🚁</Text>
              <Text style={styles.emptyText}>No drones registered</Text>
            </View>
          }
        />
      )}

      <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Add Drone</Text>
            <TouchableOpacity onPress={() => setModalVisible(false)}>
              <Text style={styles.modalClose}>✕</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.modalContent}>
            <FormField label="Make *" value={make} onChange={setMake} placeholder="e.g. DJI" />
            <FormField label="Model *" value={model} onChange={setModel} placeholder="e.g. Mavic 3" />
            <FormField label="Serial Number *" value={serial} onChange={setSerial} placeholder="SN-12345" />
            <FormField label="Registration Number" value={regNumber} onChange={setRegNumber} placeholder="Optional FAA reg number" />
            <TouchableOpacity
              style={[styles.submitBtn, addMutation.isPending && { opacity: 0.6 }]}
              onPress={handleAdd}
              disabled={addMutation.isPending}
            >
              {addMutation.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitBtnText}>Add Drone</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function DroneCard({ drone }: { drone: Drone }) {
  const statusColor = { active: '#22c55e', maintenance: '#f59e0b', retired: '#64748b' }[drone.status];
  return (
    <View style={styles.card}>
      <View style={styles.cardIcon}>
        <Text style={styles.cardIconText}>🚁</Text>
      </View>
      <View style={styles.cardInfo}>
        <Text style={styles.cardTitle}>{drone.make} {drone.model}</Text>
        <Text style={styles.cardSerial}>S/N: {drone.serial_number}</Text>
        {drone.registration_number && (
          <Text style={styles.cardReg}>Reg: {drone.registration_number}</Text>
        )}
      </View>
      <View style={[styles.statusBadge, { borderColor: statusColor, backgroundColor: statusColor + '20' }]}>
        <Text style={[styles.statusText, { color: statusColor }]}>{drone.status.toUpperCase()}</Text>
      </View>
    </View>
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
  addBtn: { margin: 16, backgroundColor: '#3b82f6', borderRadius: 12, padding: 14, alignItems: 'center' },
  addBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  list: { padding: 16, paddingTop: 0, gap: 10 },
  card: { backgroundColor: '#1e293b', borderRadius: 12, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardIcon: { width: 48, height: 48, backgroundColor: '#334155', borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  cardIconText: { fontSize: 24 },
  cardInfo: { flex: 1 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#f8fafc', marginBottom: 2 },
  cardSerial: { fontSize: 13, color: '#64748b' },
  cardReg: { fontSize: 12, color: '#475569' },
  statusBadge: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  statusText: { fontSize: 10, fontWeight: '700' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  empty: { paddingVertical: 80, alignItems: 'center' },
  emptyIcon: { fontSize: 48, marginBottom: 8 },
  emptyText: { color: '#475569', fontSize: 15 },
  modal: { flex: 1, backgroundColor: '#0f172a' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderColor: '#1e293b' },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#f8fafc' },
  modalClose: { fontSize: 20, color: '#64748b', padding: 4 },
  modalContent: { padding: 20 },
  formLabel: { fontSize: 13, fontWeight: '600', color: '#94a3b8', marginBottom: 6 },
  formInput: { backgroundColor: '#1e293b', borderRadius: 10, padding: 14, fontSize: 15, color: '#f8fafc', borderWidth: 1, borderColor: '#334155' },
  submitBtn: { backgroundColor: '#3b82f6', borderRadius: 12, padding: 16, alignItems: 'center', marginTop: 8 },
  submitBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
