export default function BrandLogo({ size = 'md', light = false }) {
  const boxSize = size === 'lg' ? 'w-14 h-14 rounded-2xl' : 'w-10 h-10 rounded-xl';
  const textSize = size === 'lg' ? 'text-2xl' : 'text-lg';
  const bg = light ? 'bg-white text-[#4A2B11]' : 'bg-[#4A2B11] text-white';

  return (
    <div className={`${boxSize} ${bg} flex items-center justify-center font-black tracking-tighter shadow-sm select-none relative overflow-hidden`}>
      <span className={`${textSize} leading-none`}>SR</span>
    </div>
  );
}
