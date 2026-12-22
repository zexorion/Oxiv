import React from 'react';
import type { Metadata } from 'next';
import { SupportContent } from '@/components/support/SupportContent';

export const metadata: Metadata = {
  title: 'Support Oxiv Protocol • Buy Me a Coffee & Community',
  description:
    'Support the open-source, watermark-free, and stateless Oxiv protocol. Support development via Buy Me a Coffee, GitHub stars, and community contributions.',
};

export default function SupportPage() {
  return <SupportContent />;
}
