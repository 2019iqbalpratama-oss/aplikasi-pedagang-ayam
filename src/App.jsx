import { useCallback, useEffect, useMemo, useState } from 'react';
import LoginModal from './components/LoginModal';
import KasirMobile from './components/KasirMobile';
import KasirSayuran from './components/KasirSayuran';
import RiwayatPedagang from './components/RiwayatPedagang';
import AdminDashboard from './components/AdminDashboard';
import api from './services/api';
import {
  INITIAL_CHICKEN_ITEMS,
  INITIAL_USERS,
  STORAGE_KEYS,
  createInitialTransactions,
  generateNextUserId,
  generateTransactionId,
  isSameLocalDay,
} from './data/mockData';

function loadFromStorage(key, fallbackFactory) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed !== null && parsed !== undefined) {
        return parsed;
      }
    }
  } catch {
    // Abaikan storage rusak dan gunakan data awal
  }
  return typeof fallbackFactory === 'function' ? fallbackFactory() : fallbackFactory;
}

function saveToStorage(key, value) {
  try {
    if (value === null || value === undefined) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, JSON.stringify(value));
    }
  } catch {
    // Abaikan quota error pada mode private browser
  }
}

export default function App() {
  const [users, setUsers] = useState(() =>
    loadFromStorage(STORAGE_KEYS.USERS, () => INITIAL_USERS)
  );
  const [items, setItems] = useState(() =>
    loadFromStorage(STORAGE_KEYS.ITEMS, () => INITIAL_CHICKEN_ITEMS)
  );
  const [transactions, setTransactions] = useState(() =>
    loadFromStorage(STORAGE_KEYS.TRANSACTIONS, () => createInitialTransactions())
  );
  const [activeUserId, setActiveUserId] = useState(() =>
    loadFromStorage(STORAGE_KEYS.ACTIVE_USER_ID, null)
  );
  const [merchantView, setMerchantView] = useState('kasir'); // 'kasir' | 'riwayat'

  // Persistensi otomatis ke localStorage (cache & fallback offline)
  useEffect(() => {
    saveToStorage(STORAGE_KEYS.USERS, users);
  }, [users]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.ITEMS, items);
  }, [items]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.TRANSACTIONS, transactions);
  }, [transactions]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.ACTIVE_USER_ID, activeUserId);
  }, [activeUserId]);

  const activeUser = useMemo(() => {
    if (!activeUserId) return null;
    const found = users.find((u) => u.id_user === activeUserId);
    if (!found || found.status !== 'aktif') return null;
    return found;
  }, [users, activeUserId]);

  // Sinkronisasi data dari Backend API saat aplikasi dimuat / peran berubah
  const syncFromApi = useCallback(async (role) => {
    try {
      const [fetchedUsers, fetchedItems, fetchedTransactions] = await Promise.all([
        role === 'admin' ? api.fetchAdminUsers() : api.fetchPublicUsers(),
        api.fetchItems(),
        api.fetchTodayTransactions(),
      ]);

      if (Array.isArray(fetchedUsers) && fetchedUsers.length > 0) {
        setUsers((prev) => {
          const prevMap = new Map(prev.map((u) => [u.id_user, u]));
          return fetchedUsers.map((u) => ({
            ...prevMap.get(u.id_user),
            ...u,
          }));
        });
      }

      if (Array.isArray(fetchedItems) && fetchedItems.length > 0) {
        setItems(fetchedItems);
      }

      if (Array.isArray(fetchedTransactions)) {
        setTransactions(fetchedTransactions);
      }
    } catch {
      // Tetap gunakan cache localStorage jika server backend sedang offline
    }
  }, []);

  useEffect(() => {
    syncFromApi(activeUser?.role);
  }, [activeUser?.role, syncFromApi]);

  // Sinkronisasi antar tab browser (fallback lokal)
  useEffect(() => {
    const handleStorageSync = (e) => {
      if (e.key === STORAGE_KEYS.ITEMS && e.newValue) {
        try {
          setItems(JSON.parse(e.newValue));
        } catch {
          // ignore
        }
      } else if (e.key === STORAGE_KEYS.USERS && e.newValue) {
        try {
          setUsers(JSON.parse(e.newValue));
        } catch {
          // ignore
        }
      } else if (e.key === STORAGE_KEYS.TRANSACTIONS && e.newValue) {
        try {
          setTransactions(JSON.parse(e.newValue));
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('storage', handleStorageSync);
    return () => window.removeEventListener('storage', handleStorageSync);
  }, []);

  // Semua transaksi hari ini (terurut terbaru di atas)
  const todayTransactions = useMemo(() => {
    const now = new Date();
    return transactions
      .filter((tx) => isSameLocalDay(tx.timestamp, now))
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [transactions]);

  // Transaksi hari ini khusus pedagang ayam / toko sayuran yang sedang login
  const activeUserTodayTxs = useMemo(() => {
    if (!activeUser || activeUser.role === 'admin') return [];
    return todayTransactions.filter((tx) => tx.id_user === activeUser.id_user);
  }, [todayTransactions, activeUser]);

  const handleLogin = async (normalizedId, pin) => {
    try {
      const response = await api.login(normalizedId, pin);
      const loggedInUser = response.user;
      setUsers((prev) => {
        const exists = prev.some((u) => u.id_user === loggedInUser.id_user);
        return exists
          ? prev.map((u) =>
              u.id_user === loggedInUser.id_user ? { ...u, ...loggedInUser } : u
            )
          : [...prev, loggedInUser];
      });
      setActiveUserId(loggedInUser.id_user);
      setMerchantView('kasir');
      await syncFromApi(loggedInUser.role);
      return { ok: true };
    } catch (err) {
      if (!err.isNetworkError) {
        return { ok: false, error: err.message };
      }

      const foundUser = users.find((u) => u.id_user.toUpperCase() === normalizedId);
      if (!foundUser) {
        return { ok: false, error: `ID User "${normalizedId}" tidak ditemukan.` };
      }
      if (foundUser.status !== 'aktif') {
        return {
          ok: false,
          error: `Akun ${foundUser.id_user} (${foundUser.nama}) sedang NONAKTIF. Hubungi Admin Super.`,
        };
      }
      if (foundUser.pin !== pin) {
        return { ok: false, error: 'PIN salah. Periksa kembali angka PIN Anda.' };
      }

      setActiveUserId(foundUser.id_user);
      setMerchantView('kasir');
      return { ok: true };
    }
  };

  const handleLogout = () => {
    setActiveUserId(null);
    setMerchantView('kasir');
  };

  const handleSaveTransaction = async ({
    item_type = 'ayam',
    items: soldItems,
    total_berat_kg,
    total_pcs = 0,
    total_bayar,
    final_total_bayar,
    metode_bayar,
    nama_pembeli,
    catatan = '',
  }) => {
    if (!activeUser) return null;

    try {
      const created = await api.createTransaction({
        id_user: activeUser.id_user,
        item_type,
        metode_bayar,
        nama_pembeli: metode_bayar === 'BON/HUTANG' ? nama_pembeli : '',
        final_total_bayar,
        catatan,
        items: soldItems,
      });
      setTransactions((prev) => [created, ...prev]);
      return created;
    } catch (err) {
      if (!err.isNetworkError) {
        throw err;
      }

      const newTx = {
        id_transaksi: generateTransactionId(transactions),
        id_user: activeUser.id_user,
        nama_pedagang: activeUser.nama,
        user_role: activeUser.role,
        item_type,
        timestamp: new Date().toISOString(),
        metode_bayar,
        nama_pembeli: metode_bayar === 'BON/HUTANG' ? nama_pembeli : '',
        status_lunas: metode_bayar !== 'BON/HUTANG',
        items: soldItems,
        total_berat_kg: total_berat_kg || 0,
        total_pcs: total_pcs || 0,
        total_bayar: final_total_bayar || total_bayar,
        catatan,
      };

      setTransactions((prev) => [newTx, ...prev]);
      return newTx;
    }
  };

  const handleSaveSayuranTransaction = async ({ total_bayar, catatan = '' }) => {
    if (!activeUser) return null;

    try {
      const created = await api.createTransaction({
        id_user: activeUser.id_user,
        item_type: 'sayuran',
        metode_bayar: 'QRIS',
        total_bayar,
        catatan,
        items: [],
      });
      setTransactions((prev) => [created, ...prev]);
      return created;
    } catch (err) {
      if (!err.isNetworkError) {
        throw err;
      }

      const newTx = {
        id_transaksi: generateTransactionId(transactions),
        id_user: activeUser.id_user,
        nama_pedagang: activeUser.nama,
        user_role: 'sayuran',
        item_type: 'sayuran',
        timestamp: new Date().toISOString(),
        metode_bayar: 'QRIS',
        nama_pembeli: '',
        status_lunas: true,
        items: [],
        total_berat_kg: 0,
        total_pcs: 0,
        total_bayar,
        catatan,
      };

      setTransactions((prev) => [newTx, ...prev]);
      return newTx;
    }
  };

  const handleSettleBon = async (idTransaksi) => {
    try {
      await api.settleTransaction(idTransaksi);
    } catch (err) {
      if (!err.isNetworkError) return;
    }

    setTransactions((prev) =>
      prev.map((tx) =>
        tx.id_transaksi === idTransaksi ? { ...tx, status_lunas: true } : tx
      )
    );
  };

  const handleUpdatePrices = async (updatedPriceMap) => {
    try {
      const updatedItems = await api.updateItemPrices(
        updatedPriceMap,
        activeUser?.id_user || 'ADM-001'
      );
      if (Array.isArray(updatedItems) && updatedItems.length > 0) {
        setItems(updatedItems);
        return;
      }
    } catch (err) {
      if (!err.isNetworkError) {
        throw err;
      }
    }

    const nowIso = new Date().toISOString();
    setItems((prev) =>
      prev.map((item) => {
        const nextPrice = updatedPriceMap[item.id_item];
        if (typeof nextPrice === 'number' && nextPrice >= 0) {
          return { ...item, harga_per_kg: nextPrice, updated_at: nowIso };
        }
        return item;
      })
    );
  };

  const handleAddMerchant = async ({
    nama,
    pin,
    role = 'pedagang',
    custom_price_per_kg = null,
    custom_price_per_pcs = null,
  }) => {
    try {
      const created = await api.createMerchant({
        nama,
        pin,
        role,
        custom_price_per_kg,
        custom_price_per_pcs,
      });
      setUsers((prev) => [...prev, created]);
      return created;
    } catch (err) {
      if (!err.isNetworkError) {
        throw err;
      }

      const nextId = generateNextUserId(users, role);
      const newUser = {
        id_user: nextId,
        nama,
        role,
        pin,
        status: 'aktif',
        custom_price_per_kg: role === 'pedagang' ? custom_price_per_kg : null,
        custom_price_per_pcs: role === 'pedagang' ? custom_price_per_pcs : null,
        created_at: new Date().toISOString(),
      };
      setUsers((prev) => [...prev, newUser]);
      return newUser;
    }
  };

  const handleUpdateUser = async (idUser, payload) => {
    try {
      const updated = await api.updateUser(idUser, payload);
      setUsers((prev) =>
        prev.map((u) => (u.id_user === idUser ? { ...u, ...updated } : u))
      );
      return updated;
    } catch (err) {
      if (!err.isNetworkError) {
        throw err;
      }

      setUsers((prev) =>
        prev.map((u) => (u.id_user === idUser ? { ...u, ...payload } : u))
      );
      return payload;
    }
  };

  const handleToggleUserStatus = async (idUser) => {
    try {
      const updatedUser = await api.toggleUserStatus(idUser);
      setUsers((prev) =>
        prev.map((u) => (u.id_user === idUser ? { ...u, ...updatedUser } : u))
      );
      return;
    } catch (err) {
      if (!err.isNetworkError) return;
    }

    setUsers((prev) =>
      prev.map((u) => {
        if (u.id_user !== idUser || u.role === 'admin') return u;
        return { ...u, status: u.status === 'aktif' ? 'nonaktif' : 'aktif' };
      })
    );
  };

  // Belum login -> tampilkan LoginModal
  if (!activeUser) {
    return <LoginModal users={users} onLogin={handleLogin} />;
  }

  // Login sebagai Admin Super -> Dashboard Admin Super
  if (activeUser.role === 'admin') {
    return (
      <AdminDashboard
        activeUser={activeUser}
        users={users}
        items={items}
        todayTransactions={todayTransactions}
        onUpdatePrices={handleUpdatePrices}
        onAddMerchant={handleAddMerchant}
        onUpdateUser={handleUpdateUser}
        onToggleUserStatus={handleToggleUserStatus}
        onLogout={handleLogout}
      />
    );
  }

  // Login sebagai Toko Sayuran (SYR-001) -> Layar Khusus Input QRIS (sembunyikan UI ayam)
  if (activeUser.role === 'sayuran') {
    return (
      <KasirSayuran
        activeUser={activeUser}
        todayTransactions={activeUserTodayTxs}
        onSaveSayuranTransaction={handleSaveSayuranTransaction}
        onLogout={handleLogout}
      />
    );
  }

  // Login sebagai Pedagang Ayam -> Layar Riwayat atau Layar Kasir Mobile
  if (merchantView === 'riwayat') {
    return (
      <RiwayatPedagang
        activeUser={activeUser}
        transactions={activeUserTodayTxs}
        onBackToKasir={() => setMerchantView('kasir')}
        onSettleBon={handleSettleBon}
      />
    );
  }

  return (
    <KasirMobile
      activeUser={activeUser}
      items={items}
      todayTransactionCount={activeUserTodayTxs.length}
      onSaveTransaction={handleSaveTransaction}
      onOpenHistory={() => setMerchantView('riwayat')}
      onLogout={handleLogout}
    />
  );
}
