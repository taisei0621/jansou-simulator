import { Suspense } from 'react';
import { PrototypeTable } from '@/components/PrototypeTable';

export default function TablePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center p-4">
          <p className="text-sm text-emerald-200">卓を読み込み中...</p>
        </div>
      }
    >
      <PrototypeTable />
    </Suspense>
  );
}
