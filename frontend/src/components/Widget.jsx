import React from 'react';
import { BadgeStock } from './BadgeStock';

export const Widget = ({ title, value, icon }) => (
  <div className="bg-white rounded shadow p-4 flex items-center">
    {icon && <div className="mr-3 text-primary">{icon}</div>}
    <div>
      <p className="text-sm text-gray-500">{title}</p>
      <p className="text-xl font-bold text-gray-800">{value}</p>
    </div>
  </div>
);
