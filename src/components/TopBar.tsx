import React from 'react';
import { Compass } from 'lucide-react';

interface TopBarProps {
  onNearMe: () => void;
  isGeolocating: boolean;
  isGeoActive: boolean;
}

const TopBar: React.FC<TopBarProps> = ({ onNearMe, isGeolocating, isGeoActive }) => {
  return null;
};

export default TopBar;
