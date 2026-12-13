import React from 'react';
import { PageHeader } from '../../components/layout/PageHeader';
import { shoppingSections } from './shoppingSections';
import type { ShoppingSection } from './shoppingSections';

export const ShoppingPage: React.FC<{ section: ShoppingSection }> = ({ section }) => (
  <PageHeader title={shoppingSections.find(page => page.id === section)?.label ?? 'Shopping'} />
);
