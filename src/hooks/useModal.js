import { useState, useRef, useCallback } from "react";

const useModal = () => {
  const [modal, setModal] = useState(null);
  const accionModalRef = useRef(null);

  const abrirModal = useCallback(({
    titulo,
    mensaje,
    confirmar = "Aceptar",
    cancelar = "Cancelar",
    peligro = false,
    accion = null,
  }) => {
    accionModalRef.current = accion;

    setModal({
      titulo,
      mensaje,
      confirmar,
      cancelar,
      peligro,
    });
  }, []);

  const cerrarModal = useCallback(() => {
    setModal(null);
    accionModalRef.current = null;
  }, []);

  const confirmarModal = useCallback(async () => {
    const accion = accionModalRef.current;

    cerrarModal();

    if (accion) {
      await accion();
    }
  }, [cerrarModal]);

  const mostrarAviso = useCallback((titulo, mensaje) => {
    abrirModal({
      titulo,
      mensaje,
      cancelar: null,
    });
  }, [abrirModal]);

  return {
    modal,
    abrirModal,
    cerrarModal,
    confirmarModal,
    mostrarAviso,
  };
};

export default useModal;