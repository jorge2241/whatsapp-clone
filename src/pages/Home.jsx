import Sidebar from "../components/Sidebar/Sidebar";
import Chat from "../components/Chat/Chat";

import { useContext, useEffect } from "react";
import { AppContext } from "../context/AppContext";

import {
  collection,
  onSnapshot,
  query,
  where
} from "firebase/firestore";

import { db, auth } from "../servicios/firebase";

import { signOut } from "firebase/auth";
import { useNavigate } from "react-router-dom";

import "./Home.css";
import Avatar from "../components/Avatar/Avatar";

function Home() {
  const { state, dispatch } = useContext(AppContext);
  const navigate = useNavigate();

  // Escuchar usuarios y conversaciones
  useEffect(() => {
    const uid = state.user?.uid;

    if (!uid) return;

    let usuariosActuales = [];
    let conversacionesActuales = [];

    let usuariosCargados = false;
    let conversacionesCargadas = false;

    const actualizarChats = () => {
      if (!usuariosCargados || !conversacionesCargadas) return;

      const conversacionesPorUsuario = new Map();

      conversacionesActuales.forEach((chat) => {
        const otroParticipante = chat.participants?.find(
          (participante) => participante !== uid
        );

        if (otroParticipante) {
          conversacionesPorUsuario.set(otroParticipante, chat);
        }
      });

      const contactosActualizados = usuariosActuales.map((usuario) => {
  const usuarioId = usuario.uid || usuario.id;

  const conversacion = conversacionesPorUsuario.get(usuarioId);

  return {
    ...usuario,
    lastMessage: conversacion?.lastMessage || "",
    lastMessageAt: conversacion?.lastMessageAt || null,
    lastMessageSender: conversacion?.lastMessageSender || ""
  };
});

// Ordenar por fecha del último mensaje,
// mostrando primero la conversación más reciente.
contactosActualizados.sort((a, b) => {
  const fechaA = a.lastMessageAt?.toMillis
    ? a.lastMessageAt.toMillis()
    : a.lastMessageAt
      ? new Date(a.lastMessageAt).getTime()
      : 0;

  const fechaB = b.lastMessageAt?.toMillis
    ? b.lastMessageAt.toMillis()
    : b.lastMessageAt
      ? new Date(b.lastMessageAt).getTime()
      : 0;

  return fechaB - fechaA;
});

      dispatch({
        type: "SET_CHATS",
        payload: contactosActualizados
      });
    };

    // Escuchar usuarios registrados
    const usuariosRef = collection(db, "users");

    const unsubscribeUsuarios = onSnapshot(
     usuariosRef,
     { includeMetadataChanges: true },
     (snapshot) => {

      // Evitar reemplazar los usuarios por una respuesta
      // vacía que provenga solamente de la caché local.
      if (snapshot.metadata.fromCache && snapshot.empty) {
      console.log("Esperando los usuarios del servidor...");
      return;
      }

      usuariosActuales = snapshot.docs
      .map((documento) => ({
        id: documento.id,
        ...documento.data()
      }))
      .filter((usuario) => usuario.id !== uid);

      console.log(
      "FOTOGRAFÍAS RECIBIDAS DE FIRESTORE:",
        usuariosActuales.map((usuario) => ({
        nombre: usuario.name,
        foto: usuario.photo
       }))
      );

      usuariosCargados = true;
      actualizarChats();
    },
     (error) => {
      console.error("Error al escuchar usuarios:", error);
    }
   );

    // Escuchar conversaciones del usuario
    const chatsRef = collection(db, "chats");

    const chatsQuery = query(
      chatsRef,
      where("participants", "array-contains", uid)
    );

    const unsubscribeChats = onSnapshot(
      chatsQuery,
      (snapshot) => {
        conversacionesActuales = snapshot.docs.map(
          (documento) => ({
            id: documento.id,
            ...documento.data()
          })
        );

        conversacionesCargadas = true;
        actualizarChats();
      },
      (error) => {
        console.error("Error al escuchar conversaciones:", error);
      }
    );

    return () => {
      unsubscribeUsuarios();
      unsubscribeChats();
    };

  }, [state.user?.uid, dispatch]);

  // Escuchar solicitudes recibidas
  useEffect(() => {
    const uid = state.user?.uid;

    if (!uid) return;

    const solicitudesRef = collection(db, "chatRequests");

    const q = query(
      solicitudesRef,
      where("receiverId", "==", uid),
      where("status", "==", "pending")
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const solicitudes = snapshot.docs.map((documento) => ({
          id: documento.id,
          ...documento.data()
        }));

        dispatch({
          type: "SET_REQUESTS",
          payload: solicitudes
        });
      },
      (error) => {
        console.error("Error al escuchar solicitudes:", error);
      }
    );

    return () => unsubscribe();

  }, [state.user?.uid, dispatch]);

  // Cerrar sesión
  const cerrarSesion = async () => {
    try {
      await signOut(auth);

      dispatch({
        type: "LOGOUT"
      });

      navigate("/");

    } catch (error) {
      console.error("Error al cerrar sesión:", error);
    }
  };

  return (
    <div className="home-container">

      <aside className={`home-sidebar ${
        state.selectedChat ? "sidebar-selected" : ""
      }`}>

        <div className="home-user">

          <div className="home-user-info">

            <Avatar
              src={state.user?.photo}
              name={state.user?.name}
              className="home-avatar"
             />

            <div className="home-user-details">
              <strong>{state.user?.name}</strong>
              <span>{state.user?.email}</span>
            </div>

          </div>

          <button
            className="logout-button"
            onClick={cerrarSesion}
            title="Cerrar sesión"
          >
            <span>↪️</span>
          </button>

        </div>

        <div className="home-sidebar-content">
          <Sidebar />
        </div>

      </aside>

      <main className={`home-chat ${
        state.selectedChat ? "chat-selected" : ""
      }`}>

        <Chat
          key={
            state.selectedChat?.uid ||
            state.selectedChat?.id ||
            "sin-chat"
          }
        />

      </main>

    </div>
  );
}

export default Home;