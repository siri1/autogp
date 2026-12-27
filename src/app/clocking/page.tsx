'use client';

import MechanicBoard from '@/components/clocking/MechanicBoard';

export default function ClockingPage() {
  const language = 'pt';

  const translations = {
    pt: {
      title: 'Quadro de Oficina',
      subtitle: 'Monitorize em tempo real o status dos mecânicos',
      description: 'Acompanhe quais mecânicos estão trabalhando e quanto tempo já passaram em cada tarefa'
    },
    en: {
      title: 'Workshop Board',
      subtitle: 'Real-time mechanic status monitoring',
      description: 'Track which mechanics are working and how long they have spent on each task'
    }
  };

  const t = translations[language as keyof typeof translations] || translations.pt;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold dark:text-white">{t.title}</h1>
        <p className="text-gray-600 dark:text-gray-400">{t.subtitle}</p>
        <p className="text-sm text-gray-500 dark:text-gray-500 mt-2">
          {t.description}
        </p>
      </div>

      {/* Board */}
      <MechanicBoard refreshInterval={5000} />
    </div>
  );
}
