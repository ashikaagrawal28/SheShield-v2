import React from 'react';
import { render, screen } from '@testing-library/react';
import App from './App';

// Mock framer-motion and icon libraries to prevent Jest JSX compilation issues
jest.mock('framer-motion', () => ({
  motion: {
    div: 'div',
    h1: 'h1',
    p: 'p'
  }
}));

jest.mock('react-icons/md', () => ({
  MdSecurity: () => 'MdSecurity',
  MdDelete: () => 'MdDelete',
  MdAdd: () => 'MdAdd',
  MdLocationOn: () => 'MdLocationOn',
  MdVerifiedUser: () => 'MdVerifiedUser'
}));

jest.mock('react-icons/fa', () => ({
  FaHandsHelping: () => 'FaHandsHelping',
  FaMapMarkerAlt: () => 'FaMapMarkerAlt',
  FaBell: () => 'FaBell',
  FaPhoneAlt: () => 'FaPhoneAlt',
  FaPlus: () => 'FaPlus',
  FaCross: () => 'FaCross',
  FaHospital: () => 'FaHospital',
  FaShieldAlt: () => 'FaShieldAlt'
}));

test('renders SheShield branding text', () => {
  render(React.createElement(App));
  const brandElements = screen.getAllByText(/SheShield/i);
  expect(brandElements.length).toBeGreaterThan(0);
});
