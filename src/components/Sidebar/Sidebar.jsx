import { useContext, useEffect, useRef, useState } from "react";
import { AppContext } from "../../context/AppContext";
import Requests from "../Requests/Requests";

import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  serverTimestamp
} from "firebase/firestore";

import { db } from "../../servicios/firebase";

import "./Sidebar.css";
import Avatar from "../Avatar/Avatar";
import ChatModal from "../ChatModal/ChatModal";
import useModal from "../../hooks/useModal";

function Sidebar() {
  const { state, dispatch } = useContext(AppContext);

  const [configuraciones, setConfiguraciones] = useState({});
  const [menuAbierto, setMenuAbierto] = useState(null);
  const menuRef = useRef(null);
  const [mostrarArchivados, setMostrarArchivados] = useState(false);

  const {
    modal,
    abrirModal,
    cerrarModal,
    confirmarModal,
    mostrarAviso,
  } = useModal();

  const usuarioActual = state.user?.uid;

  // ID único para los ajustes personales de cada conversación.
  const obtenerChatId = (usuarioId) => {
    return [usuarioActual, usuarioId].sort().join("_");
  };

  const obtenerSettingId = (chatId) => {
    return `${usuarioActual}_${chatId}`;
  };

  // Escuchar únicamente los ajustes del usuario actual.
  useEffect(() => {
    if (!usuarioActual) return;

    const referencia = collection(db, "chatSettings");

    const cancelar = onSnapshot(referencia, (snapshot) => {
      const nuevosAjustes = {};

      snapshot.docs.forEach((documento) => {
        const datos = documento.data();

        if (datos.userId === usuarioActual) {
          nuevosAjustes[datos.chatId] = datos;
        }
      });

      setConfiguraciones(nuevosAjustes);
    }, (error) => {
      console.error("Error al cargar chatSettings:", error);
    });

    return () => cancelar();
  }, [usuarioActual]);

  // Cerrar el menú de un contacto al hacer clic fuera o pulsar Escape.
  useEffect(() => {
    if (menuAbierto === null) return;

    const manejarClickFuera = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuAbierto(null);
      }
    };

    const manejarEscape = (event) => {
      if (event.key === "Escape") {
        setMenuAbierto(null);
      }
    };

    document.addEventListener("mousedown", manejarClickFuera);
    document.addEventListener("keydown", manejarEscape);

    return () => {
      document.removeEventListener("mousedown", manejarClickFuera);
      document.removeEventListener("keydown", manejarEscape);
    };
  }, [menuAbierto]);

  // Crear o actualizar un ajuste personal.
  const actualizarConfiguracion = async (usuario, cambios) => {
    if (!usuarioActual) return;

    const usuarioId = usuario.uid || usuario.id;
    const chatId = obtenerChatId(usuarioId);
    const settingId = obtenerSettingId(chatId);

    try {
      await setDoc(
        doc(db, "chatSettings", settingId),
        {
          userId: usuarioActual,
          chatId,
          archived: false,
          unread: false,
          blocked: false,
          hidden: false,
          ...configuraciones[chatId],
          ...cambios,
          updatedAt: serverTimestamp()
        },
        { merge: true }
      );

      setMenuAbierto(null);
    } catch (error) {
      console.error("Error al actualizar configuración:", error);
      mostrarAviso("Error", "No se pudo actualizar la configuración.");
    }
  };

  // Formatear hora del último mensaje.
  const formatearHora = (fecha) => {
    if (!fecha) return "";

    const date = fecha.toDate
      ? fecha.toDate()
      : new Date(fecha);

    return date.toLocaleTimeString("es-AR", {
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  const contactos = (state.chats || []).filter((usuario) => {
    const usuarioId = usuario.uid || usuario.id;
    const chatId = obtenerChatId(usuarioId);
    const ajustes = configuraciones[chatId] || {};

    if (ajustes.hidden || ajustes.deleted) return false; // deleted contempla ajustes antiguos.

    return mostrarArchivados
      ? ajustes.archived === true
      : ajustes.archived !== true;
  });

  // Las conversaciones fijadas aparecen primero, como en WhatsApp.
  const contactosOrdenados = [...contactos].sort((a, b) => {
    const idA = a.uid || a.id;
    const idB = b.uid || b.id;
    const chatA = obtenerChatId(idA);
    const chatB = obtenerChatId(idB);
    return Number(!!configuraciones[chatB]?.pinned) -
      Number(!!configuraciones[chatA]?.pinned);
  });

  const confirmarAccionContacto = (usuario, { titulo, mensaje, texto, cambios }) => {
    setMenuAbierto(null);
    abrirModal({
      titulo,
      mensaje,
      confirmar: texto,
      cancelar: "Cancelar",
      peligro: true,
      accion: () => actualizarConfiguracion(usuario, cambios),
    });
  };

  const seleccionarContacto = (usuario) => {
    setMenuAbierto(null);
    dispatch({
      type: "SELECT_CHAT",
      payload: usuario
    });

    actualizarConfiguracion(usuario, {
      unread: false
    });
  };

  const abrirMenu = (event, usuarioId) => {
    event.stopPropagation();

    setMenuAbierto(
      menuAbierto === usuarioId ? null : usuarioId
    );
  };

  return (
    <div className="sidebar">

      {/* SOLICITUDES */}
      {!mostrarArchivados && <Requests />}

      {/* ENCABEZADO */}
      <div className="sidebar-encabezado">
        <h2>
          {mostrarArchivados ? "Chats archivados" : "Mis chats"}
        </h2>

        <button
          className="sidebar-boton-archivados"
          onClick={() => {
            setMostrarArchivados(!mostrarArchivados);
            setMenuAbierto(null);
          }}
        >
          {mostrarArchivados ? "Volver a mis chats" : "Archivados"}
        </button>
      </div>

      {/* LISTA DE CONTACTOS */}
      {contactosOrdenados.map((usuario) => {
        const usuarioId = usuario.uid || usuario.id;
        const chatId = obtenerChatId(usuarioId);
        const ajustes = configuraciones[chatId] || {};

        const seleccionado =
          (state.selectedChat?.uid || state.selectedChat?.id) === usuarioId;

        return (
          <div
            key={usuarioId}
            className={`sidebar-contacto ${
              seleccionado ? "seleccionado" : ""
            }`}
            onClick={() => seleccionarContacto(usuario)}
          >

           <Avatar
            src={usuario.photo}
            name={usuario.name}
             className="sidebar-avatar"
            />

            <div className="sidebar-contacto-info">

              <div className="sidebar-contacto-superior">
                <strong>{usuario.name}</strong>

                <small>
                  {formatearHora(usuario.lastMessageAt)}
                </small>
              </div>

              <div className="sidebar-contacto-inferior">
                <p>
                  {ajustes.blocked
                    ? "Contacto bloqueado"
                    : ajustes.unread
                    ? "Mensaje sin leer"
                    : usuario.lastMessage
                    ? (
                        usuario.lastMessageSender === usuarioActual
                          ? `Vos:${usuario.lastMessage}` 
                          : usuario.lastMessage
                      )
                    : usuario.email
                  }
                </p>

                {ajustes.unread && (
                  <span className="sidebar-indicador-no-leido">
                    !
                  </span>
                )}
              </div>

            </div>

            {/* MENÚ DE TRES PUNTOS */}
            <div
              className="sidebar-menu-contenedor"
              ref={menuAbierto === usuarioId ? menuRef : null}
            >

              <button
                className="sidebar-menu-boton"
                onClick={(event) => abrirMenu(event, usuarioId)}
                title="Opciones del contacto"
              >
                <span className="sidebar-flecha-menu" aria-hidden="true">⌄</span>
              </button>

              {menuAbierto === usuarioId && (
                <div
                  className="sidebar-menu"
                  onClick={(event) => event.stopPropagation()}
                >

                  <button
                    onClick={() => actualizarConfiguracion(usuario, {
                      archived: !ajustes.archived
                    })}
                  >
                    {ajustes.archived ? "Desarchivar chat" : "Archivar chat"}
                  </button>

                  <button
                    onClick={() => actualizarConfiguracion(usuario, {
                      muted: !ajustes.muted
                    })}
                  >
                    {ajustes.muted ? "Activar notificaciones" : "Silenciar notificaciones"}
                  </button>

                  <button
                    onClick={() => actualizarConfiguracion(usuario, {
                      pinned: !ajustes.pinned
                    })}
                  >
                    {ajustes.pinned ? "Desfijar chat" : "Fijar chat"}
                  </button>

                  <button
                    onClick={() => actualizarConfiguracion(usuario, {
                      unread: !ajustes.unread
                    })}
                  >
                    {ajustes.unread ? "Marcar como leído" : "Marcar como no leído"}
                  </button>

                  <button
                    onClick={() => actualizarConfiguracion(usuario, {
                      favorite: !ajustes.favorite
                    })}
                  >
                    {ajustes.favorite ? "Quitar de favoritos" : "Añadir a favoritos"}
                  </button>

                  <button
                    onClick={() => {
                      setMenuAbierto(null);
                      dispatch({ type: "SELECT_CHAT", payload: null });
                    }}
                  >
                    Cerrar chat
                  </button>

                  <button
                    className="sidebar-menu-peligro"
                    onClick={() => confirmarAccionContacto(usuario, {
                      titulo: "Ocultar conversación",
                      mensaje: "¿Querés ocultar esta conversación de tu lista? Los mensajes compartidos se conservarán.",
                      texto: "Ocultar",
                      cambios: { hidden: true }
                    })}
                  >
                    Ocultar chat
                  </button>

                  <button
                    className="sidebar-menu-peligro"
                    onClick={() => confirmarAccionContacto(usuario, {
                      titulo: ajustes.blocked ? "Desbloquear contacto" : "Bloquear contacto",
                      mensaje: ajustes.blocked
                        ? "¿Querés desbloquear este contacto?"
                        : "¿Querés bloquear este contacto?",
                      texto: ajustes.blocked ? "Desbloquear" : "Bloquear",
                      cambios: { blocked: !ajustes.blocked }
                    })}
                  >
                    {ajustes.blocked ? "Desbloquear contacto" : "Bloquear contacto"}
                  </button>
                </div>
              )}

            </div>

          </div>
        );
      })}

      {contactos.length === 0 && (
        <p className="sidebar-sin-contactos">
          {mostrarArchivados
            ? "No hay conversaciones archivadas."
            : "Todavía no hay conversaciones."}
        </p>
      )}

      <ChatModal
        modal={modal}
        cerrarModal={cerrarModal}
        confirmarModal={confirmarModal}
      />
    </div>
  );
}

export default Sidebar;