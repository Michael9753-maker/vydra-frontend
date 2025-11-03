// src/context/PremiumModalContext.jsx
import React, { createContext, useContext, useState } from "react";
import PremiumModal from "../components/PremiumModal";

const PremiumModalContext = createContext({
  openModal: () => {},
  closeModal: () => {},
  open: false,
});

export function PremiumModalProvider({ children }) {
  const [open, setOpen] = useState(false);
  const openModal = () => setOpen(true);
  const closeModal = () => setOpen(false);

  return (
    <PremiumModalContext.Provider value={{ openModal, closeModal, open }}>
      {children}
      <PremiumModal open={open} onClose={closeModal} />
    </PremiumModalContext.Provider>
  );
}

export function usePremiumModal() {
  return useContext(PremiumModalContext);
}
