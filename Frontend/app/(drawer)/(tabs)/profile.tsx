/* screens/ProfileScreen.tsx - Version iPhone X */
import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
  KeyboardAvoidingView,
  SafeAreaView,
  StatusBar,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import * as Animatable from 'react-native-animatable';
import * as SplashScreen from 'expo-splash-screen';
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import DateTimePickerModal from 'react-native-modal-datetime-picker';

import { useTheme } from '@/context/ThemeContext';
import { useAppStore } from '@/store';
import { getProfile, updateProfile, uploadProfileImage } from '@/services/auth';
import { getImageUrl } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import useRefresh from '@/hooks/useRefresh';

import Avatar from '@/components/ui/Avatar';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';

import {
  CircleUser as UserIcon,
  Cake as CakeIcon,
  Ruler,
  Weight,
  Mars,
  Venus,
  CreditCard as Edit3,
} from 'lucide-react-native';

/* -------------------------------------------------------------------------- */
export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { actualTheme } = useTheme();
  const isDark = actualTheme === 'dark';

  /* ---------------- Fonts ---------------- */
  const [fontsLoaded, fontError] = useFonts({
    'Inter-Regular': Inter_400Regular,
    'Inter-Medium': Inter_500Medium,
    'Inter-SemiBold': Inter_600SemiBold,
    'Inter-Bold': Inter_700Bold,
  });
  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  /* ------------- Stores & auth ---------- */
  const { updateUserData } = useAuth();
  const token = useAppStore((s) => s.token) as string;
  const setUserStore = useAppStore((s) => s.setUser);
  const currentUser = useAppStore((s) => s.user);

  /* ------------- Local state ------------ */
  const [user, setUser] = useState({
    fullName: '',
    gender: '',
    age: '',
    height: '',
    weight: '',
    birthday: '',
    profileImage: '',
  });
  const [formData, setFormData] = useState(user);
  const [modal, setModal] = useState(false);
  const [isSaving, setSaving] = useState(false);
  const [isImgLoad, setImgLoad] = useState(false);
  const [showDate, setShowDate] = useState(false);

  /* ---------- Fetch profile (memo) ------ */
  const fetchProfile = useCallback(async () => {
    if (!token) return;
    try {
      const res = await getProfile(token);
      const u = res.user;

      const mapped = {
        fullName: u.fullName,
        gender: u.gender,
        age: u.age?.toString() ?? '',
        height: u.height?.toString() ?? '',
        weight: u.weight?.toString() ?? '',
        birthday: u.birthday,
        profileImage: u.profileImage,
      };
      setUser(mapped);
      setUserStore(u);
    } catch (err) {
      console.error('fetchProfile', err);
      Toast.show({ type: 'error', text1: 'Failed to load profile' });
    }
  }, [token, setUserStore]);

  const { refreshing, onRefresh } = useRefresh(fetchProfile);
  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const niceDate = (iso: string) =>
    iso
      ? new Date(iso).toLocaleDateString(undefined, {
          month: 'long',
          day: 'numeric',
          year: 'numeric',
        })
      : '';

  /* ---------- Image picker - Corrigé pour iPhone X ----------- */
  const handleImagePick = async () => {
    try {
      // Vérification des permissions
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Toast.show({
          type: 'error',
          text1: 'Permission requise',
          text2: 'Autorisez l\'accès à vos photos pour modifier votre profil',
        });
        return;
      }

      // Lancement du sélecteur d'images
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
        allowsMultipleSelection: false, // Important pour iPhone X
      });

      // Vérification de l'annulation
      if (result.canceled) return;

      setImgLoad(true);

      // Extraction de l'image (nouvelle API Expo)
      const asset = result.assets?.[0];
      if (!asset) return;

      const uri = asset.uri;
      const fileName = asset.fileName || uri.split('/').pop() || 'photo.jpg';
      const mimeType = asset.mimeType || 'image/jpeg';

      // Préparation du FormData
      const fd = new FormData();
      fd.append('profileImage', {
        uri,
        name: fileName,
        type: mimeType,
      } as any);

      // Envoi au serveur
      const res = await uploadProfileImage(token, fd);
      const newFileName = res.user.profileImage;
      
      // Mise à jour de l'état
      setUser((prev) => ({ ...prev, profileImage: newFileName }));
      setUserStore({ ...currentUser, profileImage: newFileName });
      updateUserData({ profileImage: newFileName });

      Toast.show({ type: 'success', text1: 'Photo de profil mise à jour' });
    } catch (err: any) {
      console.error('Erreur de sélection d\'image:', err);
      Toast.show({
        type: 'error',
        text1: 'Échec du téléchargement',
        text2: err.message || 'Erreur inconnue',
      });
    } finally {
      setImgLoad(false);
    }
  };

  /* ------------- Sauvegarde des modifications ------------ */
  const handleSave = async () => {
    setSaving(true);
    try {
      const upd = await updateProfile(token, {
        fullName: formData.fullName.trim(),
        gender: formData.gender,
        age: parseInt(formData.age, 10) || 0,
        height: parseInt(formData.height, 10) || 0,
        weight: parseInt(formData.weight, 10) || 0,
        birthday: formData.birthday,
      });
      const u = upd.user;
      setUser({
        fullName: u.fullName,
        gender: u.gender,
        age: u.age.toString(),
        height: u.height.toString(),
        weight: u.weight.toString(),
        birthday: u.birthday,
        profileImage: u.profileImage,
      });
      setUserStore(u);
      setModal(false);
      Toast.show({ type: 'success', text1: 'Profil mis à jour' });
    } catch (e: any) {
      Toast.show({ 
        type: 'error', 
        text1: 'Échec de la mise à jour', 
        text2: e.message 
      });
    } finally {
      setSaving(false);
    }
  };

  if (!fontsLoaded && !fontError) return null;

  /* --------------------- UI --------------------- */
  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: isDark ? '#000' : '#fff' }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      
      <LinearGradient
        colors={isDark ? ['#000', '#111'] : ['#fff', '#f9fafb']}
        style={styles.bgGradient}
      />

      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={
          <RefreshControl 
            refreshing={refreshing} 
            onRefresh={onRefresh}
            tintColor={isDark ? "#fff" : "#6b7280"}
          />
        }
        contentContainerStyle={[
          styles.scrollContent,
          { 
            paddingBottom: insets.bottom + 100,
            paddingTop: 6,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ------------ Carte supérieure ------------- */}
        <Animatable.View
          animation="fadeInUp"
          duration={400}
          style={[
            styles.card,
            { 
              backgroundColor: isDark ? '#1c1c1e' : '#fff',
              marginTop: insets.top > 20 ? 0 : 10,
            },
          ]}
        >
          <TouchableOpacity onPress={handleImagePick} activeOpacity={0.85}>
            <Avatar
              size={120}
              image={getImageUrl(user.profileImage)}
              name={user.fullName}
              placeholderColor={isDark ? '#2c2c2e' : '#f3f4f6'}
            />
            {isImgLoad && (
              <View style={styles.avatarOverlay} pointerEvents="none">
                <ActivityIndicator color="#fff" size="large" />
              </View>
            )}
            <View style={styles.cameraBadge} pointerEvents="none">
              <Edit3 size={18} color="#fff" />
            </View>
          </TouchableOpacity>

          <Animatable.Text
            animation="fadeIn"
            delay={150}
            style={[styles.nameText, { color: isDark ? '#fff' : '#1e293b' }]}
          >
            {user.fullName || 'Utilisateur sans nom'}
          </Animatable.Text>

          <Button
            title="Modifier le profil"
            onPress={() => {
              setFormData(user);
              setModal(true);
            }}
            type="outline"
            icon={<Edit3 size={18} color={isDark ? '#fff' : '#4C1D95'} />}
            style={styles.editBtn}
          />
        </Animatable.View>

        {/* ------------ Carte de statistiques ----------- */}
        <Animatable.View
          animation="fadeInUp"
          delay={100}
          duration={400}
          style={[
            styles.statsCard,
            { backgroundColor: isDark ? '#1c1c1e' : '#fff' },
          ]}
        >
          {[
            { label: 'Taille', value: `${user.height || '--'} cm` },
            { label: 'Poids', value: `${user.weight || '--'} kg` },
            { label: 'Âge', value: user.age || '--' },
          ].map((it, i) => (
            <React.Fragment key={i}>
              {i > 0 && (
                <View
                  style={[
                    styles.divider,
                    { backgroundColor: isDark ? '#2c2c2e' : '#e5e7eb' },
                  ]}
                />
              )}
              <View style={styles.statItem}>
                <Animatable.Text
                  animation="fadeIn"
                  delay={200 + i * 50}
                  style={[
                    styles.statValue,
                    { color: isDark ? '#fff' : '#1e293b' },
                  ]}
                >
                  {it.value}
                </Animatable.Text>
                <Animatable.Text
                  animation="fadeIn"
                  delay={300 + i * 50}
                  style={[
                    styles.statLabel,
                    { color: isDark ? '#aeaeb2' : '#64748b' },
                  ]}
                >
                  {it.label}
                </Animatable.Text>
              </View>
            </React.Fragment>
          ))}
        </Animatable.View>

        {/* ----------- Informations personnelles --------- */}
        <Animatable.View
          animation="fadeInUp"
          delay={200}
          duration={400}
          style={[
            styles.detailCard,
            { backgroundColor: isDark ? '#1c1c1e' : '#fff' },
          ]}
        >
          <Animatable.Text
            animation="fadeIn"
            delay={250}
            style={[
              styles.sectionTitle,
              { color: isDark ? '#fff' : '#1e293b' },
            ]}
          >
            Informations personnelles
          </Animatable.Text>

          {[
            {
              icon: UserIcon,
              label: 'Nom complet',
              value: user.fullName || '--',
            },
            {
              icon: user.gender === 'female' ? Venus : Mars,
              label: 'Genre',
              value: user.gender
                ? user.gender === 'male'
                  ? 'Homme'
                  : 'Femme'
                : '--',
            },
            {
              icon: CakeIcon,
              label: 'Date de naissance',
              value: niceDate(user.birthday) || '--',
            },
            {
              icon: Ruler,
              label: 'Taille',
              value: user.height ? `${user.height} cm` : '--',
            },
            {
              icon: Weight,
              label: 'Poids',
              value: user.weight ? `${user.weight} kg` : '--',
            },
          ].map((it, i) => (
            <Animatable.View
              key={i}
              animation="fadeInUp"
              delay={300 + i * 50}
              style={[
                styles.detailItem,
                { backgroundColor: isDark ? '#2c2c2e' : '#f9fafb' },
              ]}
            >
              <it.icon size={20} color={isDark ? '#fff' : '#4C1D95'} />
              <View style={{ marginLeft: 12, flex: 1 }}>
                <Animatable.Text
                  animation="fadeIn"
                  delay={350 + i * 50}
                  style={[
                    styles.detailLabel,
                    { color: isDark ? '#aeaeb2' : '#64748b' },
                  ]}
                >
                  {it.label}
                </Animatable.Text>
                <Animatable.Text
                  animation="fadeIn"
                  delay={400 + i * 50}
                  style={[
                    styles.detailValue,
                    { color: isDark ? '#fff' : '#1e293b' },
                  ]}
                >
                  {it.value}
                </Animatable.Text>
              </View>
            </Animatable.View>
          ))}
        </Animatable.View>
      </ScrollView>

      {/* ----------- Modal d'édition ----------- */}
      {modal && (
        <View style={[
          styles.modalOverlay, 
          { paddingTop: insets.top, paddingBottom: insets.bottom }
        ]}>
          <Animatable.View
            animation="fadeInUp"
            duration={300}
            style={[
              styles.modalContainer,
              { 
                backgroundColor: isDark ? '#1c1c1e' : '#fff',
                maxHeight: '75%',
              },
            ]}
          >
            <KeyboardAvoidingView
              behavior="padding"
              keyboardVerticalOffset={insets.top + 44}
            >
              <ScrollView 
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 20 }}
              >
                {[
                  {
                    key: 'fullName',
                    placeholder: 'Nom complet',
                    keyboard: 'default',
                    icon: (
                      <UserIcon size={18} color={isDark ? '#fff' : '#4C1D95'} />
                    ),
                  },
                  {
                    key: 'age',
                    placeholder: 'Âge',
                    keyboard: 'numeric',
                    icon: (
                      <CakeIcon size={18} color={isDark ? '#fff' : '#4C1D95'} />
                    ),
                  },
                  {
                    key: 'height',
                    placeholder: 'Taille (cm)',
                    keyboard: 'numeric',
                    icon: (
                      <Ruler size={18} color={isDark ? '#fff' : '#4C1D95'} />
                    ),
                  },
                  {
                    key: 'weight',
                    placeholder: 'Poids (kg)',
                    keyboard: 'numeric',
                    icon: (
                      <Weight size={18} color={isDark ? '#fff' : '#4C1D95'} />
                    ),
                  },
                ].map((fld, idx) => (
                  <Animatable.View
                    key={fld.key}
                    animation="fadeInUp"
                    delay={idx * 70}
                    style={styles.inputWrapper}
                  >
                    <Input
                      label={fld.placeholder}
                      value={(formData as any)[fld.key] as string}
                      onChangeText={(txt) =>
                        setFormData((p) => ({ ...p, [fld.key]: txt }))
                      }
                      keyboardType={fld.keyboard as any}
                      leftIcon={fld.icon}
                    />
                  </Animatable.View>
                ))}

                {/* Boutons radio pour le genre */}
                <Animatable.View
                  animation="fadeInUp"
                  delay={350}
                  style={{ marginBottom: 16 }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                    }}
                  >
                    {['male', 'female'].map((g) => (
                      <TouchableOpacity
                        key={g}
                        style={[
                          styles.genderBtn,
                          formData.gender === g && styles.genderBtnSelected,
                          { 
                            borderColor: isDark ? '#3a3a3c' : '#d1d5db',
                            backgroundColor: formData.gender === g 
                              ? '#4C1D95' 
                              : 'transparent',
                          }
                        ]}
                        onPress={() =>
                          setFormData((p) => ({ ...p, gender: g }))
                        }
                      >
                        {g === 'male' ? (
                          <Mars
                            size={18}
                            color={formData.gender === g ? '#fff' : (isDark ? '#fff' : '#4C1D95')}
                          />
                        ) : (
                          <Venus
                            size={18}
                            color={formData.gender === g ? '#fff' : (isDark ? '#fff' : '#4C1D95')}
                          />
                        )}
                      </TouchableOpacity>
                    ))}
                  </View>
                </Animatable.View>

                {/* Sélecteur de date de naissance */}
                <Animatable.View
                  animation="fadeInUp"
                  delay={400}
                  style={styles.inputWrapper}
                >
                  <TouchableOpacity
                    style={[
                      styles.datePicker,
                      { 
                        borderColor: isDark ? '#3a3a3c' : '#e5e7eb',
                        backgroundColor: isDark ? '#2c2c2e' : '#f9fafb',
                      }
                    ]}
                    onPress={() => setShowDate(true)}
                  >
                    <CakeIcon size={18} color={isDark ? '#fff' : '#4C1D95'} />
                    <Animatable.Text
                      animation="fadeIn"
                      delay={450}
                      style={[
                        styles.datePickerText,
                        { color: isDark ? '#fff' : '#1e293b' },
                      ]}
                    >
                      {formData.birthday
                        ? niceDate(formData.birthday)
                        : 'Sélectionner une date'}
                    </Animatable.Text>
                  </TouchableOpacity>

                  <DateTimePickerModal
                    isVisible={showDate}
                    mode="date"
                    onConfirm={(date) => {
                      setShowDate(false);
                      setFormData((p) => ({
                        ...p,
                        birthday: date.toISOString(),
                      }));
                    }}
                    onCancel={() => setShowDate(false)}
                  />
                </Animatable.View>
              </ScrollView>

              {/* Actions du modal */}
              <View style={styles.modalActions}>
                <Button
                  title="Annuler"
                  onPress={() => setModal(false)}
                  type="outline"
                  style={{ flex: 1, marginRight: 8 }}
                  textStyle={{ color: isDark ? '#fff' : '#4C1D95' }}
                />
                <Button
                  title="Enregistrer"
                  loading={isSaving}
                  onPress={handleSave}
                  style={{ flex: 1, marginLeft: 8 }}
                />
              </View>
            </KeyboardAvoidingView>
          </Animatable.View>
        </View>
      )}

      <Toast position="top" topOffset={insets.top + 10} />
    </SafeAreaView>
  );
}

/* -------------------------------- Styles -------------------------------- */
const styles = StyleSheet.create({
  fill: { flex: 1 },
  bgGradient: { ...StyleSheet.absoluteFillObject },
  scrollContent: { padding: 16 },

  card: {
    alignItems: 'center',
    padding: 24,
    borderRadius: 22,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
  },
  avatarOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderRadius: 60,
  },
  cameraBadge: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    backgroundColor: '#4C1D95',
    padding: 6,
    borderRadius: 14,
  },
  nameText: {
    fontSize: 24,
    fontFamily: 'Inter-SemiBold',
    marginTop: 12,
    marginBottom: 8,
  },
  editBtn: { paddingHorizontal: 20 },

  statsCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 22,
    borderRadius: 22,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
  },
  divider: { width: 1, opacity: 0.2 },
  statItem: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 22, fontFamily: 'Inter-SemiBold' },
  statLabel: { fontSize: 14, fontFamily: 'Inter-Regular', marginTop: 4 },

  detailCard: { 
    padding: 24, 
    borderRadius: 22, 
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
  },
  sectionTitle: {
    fontSize: 20,
    fontFamily: 'Inter-SemiBold',
    marginBottom: 16,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
  },
  detailLabel: { fontSize: 13, fontFamily: 'Inter-Regular' },
  detailValue: { fontSize: 16, fontFamily: 'Inter-SemiBold', marginTop: 4 },

  modalOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    width: '86%',
    padding: 24,
    borderRadius: 22,
  },
  inputWrapper: { marginBottom: 16 },
  genderBtn: {
    flex: 1,
    marginHorizontal: 6,
    borderWidth: 1,
    padding: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  genderBtnSelected: { backgroundColor: '#4C1D95' },
  datePicker: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
  },
  datePickerText: { 
    marginLeft: 12, 
    fontFamily: 'Inter-Regular',
    fontSize: 16,
  },
  modalActions: { 
    flexDirection: 'row', 
    marginTop: 16,
    paddingTop: 8,
  },
});