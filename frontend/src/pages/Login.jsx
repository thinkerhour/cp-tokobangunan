import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useAuth } from '../context/AuthContext';
import BrandLogo from '../components/BrandLogo';
import { Eye, EyeOff, IdCard, Lock, LogIn } from 'lucide-react';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm({
    defaultValues: { username: '', password: '', remember: true },
  });

  const onSubmit = async (data) => {
    setLoading(true);
    try {
      await login(data.username, data.password);
      navigate('/dashboard', { replace: true });
    } catch {
      // handled by toast in AuthContext
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F2E7] flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-[#E5DCC8] overflow-hidden">
        {/* Top Accent Bar */}
        <div className="h-2 bg-[#4A2B11] w-full" />

        <div className="p-8">
          {/* Logo & Title */}
          <div className="flex flex-col items-center text-center mb-7">
            <BrandLogo size="lg" />
            <h1 className="mt-4 text-xl font-extrabold tracking-tight text-[#2C1A0B]">
              TOKO BANGUNAN SUMBER REZEKI
            </h1>
            <p className="text-sm text-[#6B5744] mt-1">
              Sistem Manajemen Stok &amp; Keuangan
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-[#2C1A0B]">
                  Nama Pengguna / ID Karyawan
                </label>
                <span className="text-[11px] text-[#8C7A66]">Wajib diisi</span>
              </div>
              <div className="relative">
                <IdCard className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8C7A66]" />
                <input
                  type="text"
                  {...register('username', { required: 'Nama pengguna wajib diisi' })}
                  placeholder="Contoh: owner atau karyawan1"
                  className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#D8CEB8] rounded-xl text-sm text-[#2C1A0B] placeholder:text-[#B5A895] focus:outline-none focus:ring-2 focus:ring-[#4A2B11] focus:border-transparent"
                />
              </div>
              {errors.username && (
                <p className="mt-1 text-xs text-red-600">{errors.username.message}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-[#2C1A0B]">
                  Kata Sandi Keamanan
                </label>
                <span className="text-[11px] text-[#8C7A66]">Lupa Sandi? Hubungi Owner</span>
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8C7A66]" />
                <input
                  type={showPass ? 'text' : 'password'}
                  {...register('password', { required: 'Kata sandi wajib diisi' })}
                  placeholder="Masukkan kata sandi"
                  className="w-full pl-10 pr-10 py-2.5 bg-white border border-[#D8CEB8] rounded-xl text-sm text-[#2C1A0B] placeholder:text-[#B5A895] focus:outline-none focus:ring-2 focus:ring-[#4A2B11] focus:border-transparent"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8C7A66] hover:text-[#4A2B11]"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
              )}
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 text-xs text-[#4A2B11] cursor-pointer">
                <input
                  type="checkbox"
                  {...register('remember')}
                  className="w-4 h-4 rounded accent-[#4A2B11]"
                />
                <span>Ingat Perangkat Ini di Komputer Toko</span>
              </label>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#F5ECD9] text-[#8C6D46] tracking-wide">
                POS LOKASI #1
              </span>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-[#4A2B11] hover:bg-[#3A210C] text-white font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer shadow-sm"
            >
              <LogIn className="h-4 w-4" />
              <span>{loading ? 'Memverifikasi...' : 'Masuk ke Sistem'}</span>
            </button>
          </form>
        </div>
      </div>

      <footer className="mt-6 text-center text-xs text-[#6B5744] space-y-0.5">
        <p className="font-medium">Hak Cipta &copy; 2026 Toko Bangunan Sumber Rezeki. Aman &amp; Terenkripsi.</p>
        <p className="text-[#8C7A66]">Jl. Raya Logistik No. 48, Area Gudang Utama.</p>
      </footer>
    </div>
  );
}
