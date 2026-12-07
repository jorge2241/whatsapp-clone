import { useState, useEffect, useCallback } from "react";

import {
  doc,
  setDoc,
  serverTimestamp,
  onSnapshot,
} from "firebase/firestore";

import { db } from "../servicios/firebase";

const useConfiguracionChat = ({
  usuario,
  chatId,
  settingId,
  dispatch,
  setMenuAbierto,
  abrirModal,
  mostrarAviso,
}) => {

  const [configuracionGuardada, setConfiguracionGuardada] =
    useState({
      settingId: null,
      data: {},
    });

  // Obtener solamente la configuración del chat actual.
  const configuracion =
    configuracionGuardada.settingId === settingId
      ? configuracionGuardada.data
      : {};

  // Escuchar configuración personal en Firestore.
  useEffect(() => {
    if (!settingId) return;

    const settingRef = doc(db, "chatSettings", settingId);

    const cancelar = onSnapshot(
      settingRef,
      (snapshot) => {
        setConfiguracionGuardada({
          settingId,
          data: snapshot.exists()
            ? snapshot.data()
            : {},
        });
      },
      (error) => {
        console.error(
          "Error al escuchar configuración:",
          error
        );
      }
    );

    return () => cancelar();
  }, [settingId]);

  // Actualizar configuración.
  const actualizarConfiguracion = useCallback(
    async (cambios) => {
      if (!usuario?.uid || !chatId || !settingId) return;

      try {
        await setDoc(
          doc(db, "chatSettings", settingId),
          {
            userId: usuario.uid,
            chatId,
            archived: false,
            unread: false,
            blocked: false,
            hidden: false,
            ...configuracion,
            ...cambios,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );

        setMenuAbierto(false);

        if (
          cambios.archived === true ||
          cambios.hidden === true
        ) {
          dispatch({
            type: "SELECT_CHAT",
            payload: null,
          });
        }

      } catch (error) {
        console.error(
          "Error al actualizar configuración:",
          error
        );

        mostrarAviso(
          "Error",
          "No se pudo actualizar la configuración."
        );
      }
    },
    [
      usuario?.uid,
      chatId,
      settingId,
      configuracion,
      setMenuAbierto,
      dispatch,
      mostrarAviso,
    ]
  );

  // Marcar como leído.
  const marcarComoLeido = useCallback(() => {
    actualizarConfiguracion({
      unread: false,
    });
  }, [actualizarConfiguracion]);

  // Archivar conversación.
  const archivarConversacion = useCallback(() => {
    abrirModal({
      titulo: "Archivar conversación",
      mensaje: "¿Querés archivar esta conversación?",
      confirmar: "Archivar",
      accion: () =>
        actualizarConfiguracion({
          archived: true,
        }),
    });
  }, [abrirModal, actualizarConfiguracion]);

  // Desarchivar conversación.
  const desarchivarConversacion = useCallback(() => {
    actualizarConfiguracion({
      archived: false,
    });
  }, [actualizarConfiguracion]);

  // Ocultar conversación únicamente para el usuario actual.
  const ocultarConversacion = useCallback(() => {
    abrirModal({
      titulo: "Ocultar conversación",
      mensaje:
        "¿Querés ocultar esta conversación de tu lista? Los mensajes y la conversación del otro usuario se conservarán.",
      confirmar: "Ocultar",
      peligro: true,
      accion: () =>
        actualizarConfiguracion({
          hidden: true,
        }),
    });
  }, [abrirModal, actualizarConfiguracion]);

  // Bloquear o desbloquear contacto.
  const bloquearContacto = useCallback(() => {
    const estaBloqueado =
      configuracion.blocked === true;

    abrirModal({
      titulo: estaBloqueado
        ? "Desbloquear contacto"
        : "Bloquear contacto",

      mensaje: estaBloqueado
        ? "¿Querés desbloquear este contacto?"
        : "¿Querés bloquear este contacto?",

      confirmar: estaBloqueado
        ? "Desbloquear"
        : "Bloquear",

      peligro: !estaBloqueado,

      accion: () =>
        actualizarConfiguracion({
          blocked: !estaBloqueado,
        }),
    });
  }, [
    configuracion.blocked,
    abrirModal,
    actualizarConfiguracion,
  ]);

  return {
    configuracion,
    actualizarConfiguracion,
    marcarComoLeido,
    archivarConversacion,
    desarchivarConversacion,
    ocultarConversacion,
    bloquearContacto,
  };
};

export default useConfiguracionChat;