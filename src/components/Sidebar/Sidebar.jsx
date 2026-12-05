import { useContext, useEffect, useState } from "react";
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

function Sidebar() {
  const { state, dispatch } = useContext(AppContext);

  const [configuraciones, setConfiguraciones] = useState({});
  const [menuAbierto, setMenuAbierto] = useState(null);
  const [mostrarArchivados, setMostrarArchivados] = useState(false);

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
          deleted: false,
          ...configuraciones[chatId],
          ...cambios,
          updatedAt: serverTimestamp()
        },
        { merge: true }
      );

      setMenuAbierto(null);
    } catch (error) {
      console.error("Error al actualizar configuración:", error);
      alert("No se pudo actualizar la configuración.");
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

    if (ajustes.deleted) return false;

    return mostrarArchivados
      ? ajustes.archived === true
      : ajustes.archived !== true;
  });

  const seleccionarContacto = (usuario) => {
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
      {contactos.map((usuario) => {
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
            <div className="sidebar-menu-contenedor">

              <button
                className="sidebar-menu-boton"
                onClick={(event) => abrirMenu(event, usuarioId)}
                title="Opciones del contacto"
              >
                ⋮
              </button>

              {menuAbierto === usuarioId && (
                <div
                  className="sidebar-menu"
                  onClick={(event) => event.stopPropagation()}
                >

                  <button
                    onClick={() =>
                      actualizarConfiguracion(usuario, {
                        unread: !ajustes.unread
                      })
                    }
                  >
                    {ajustes.unread
                      ? "Marcar como leído"
                      : "Marcar como no leído"}
                  </button>

                  <button
                    onClick={() =>
                      actualizarConfiguracion(usuario, {
                        archived: !ajustes.archived
                      })
                    }
                  >
                    {ajustes.archived
                      ? "Desarchivar conversación"
                      : "Archivar conversación"}
                  </button>

                  <button
                    onClick={() => {
                      const confirmar = window.confirm(
                        "¿Querés ocultar esta conversación de tu lista? Los mensajes del otro usuario no se borrarán."
                      );

                      if (confirmar) {
                        actualizarConfiguracion(usuario, {
                          deleted: true
                        });
                      }
                    }}
                  >
                    Eliminar conversación
                  </button>

                  <button
                    onClick={() => {
                      const confirmar = window.confirm(
                        ajustes.blocked
                          ? "¿Querés desbloquear este contacto?"
                          : "¿Querés bloquear este contacto?"
                      );

                      if (confirmar) {
                        actualizarConfiguracion(usuario, {
                          blocked: !ajustes.blocked
                        });
                      }
                    }}
                  >
                    {ajustes.blocked
                      ? "Desbloquear contacto"
                      : "Bloquear contacto"}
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

    </div>
  );
}

export default Sidebar;