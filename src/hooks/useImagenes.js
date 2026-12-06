import { useState, useRef, useEffect } from "react";

import {
  ref,
  uploadBytes,
  getDownloadURL,
} from "firebase/storage";

import { storage } from "../servicios/firebase";

function useImagenes() {
  const [imagen, setImagen] = useState(null);
  const [vistaPrevia, setVistaPrevia] = useState("");

  const vistaPreviaRef = useRef("");

  // Liberar la URL anterior.
  const quitarImagen = () => {
    if (vistaPreviaRef.current) {
      URL.revokeObjectURL(vistaPreviaRef.current);
      vistaPreviaRef.current = "";
    }

    setVistaPrevia("");
    setImagen(null);
  };

  // Seleccionar imagen.
  const seleccionarImagen = (e) => {
    const archivo = e.target.files?.[0];

    if (!archivo) return;

    if (!archivo.type.startsWith("image/")) {
      alert("Selecciona un archivo de imagen.");
      e.target.value = "";
      return;
    }

    if (archivo.size > 5 * 1024 * 1024) {
      alert("La imagen no puede superar los 5 MB.");
      e.target.value = "";
      return;
    }

    quitarImagen();

    const url = URL.createObjectURL(archivo);

    vistaPreviaRef.current = url;

    setVistaPrevia(url);
    setImagen(archivo);
  };

  // Subir imagen a Firebase Storage.
  const subirImagen = async ({
    archivo,
    destino,
    chatId,
  }) => {
    if (!archivo || !destino || !chatId) {
      throw new Error(
        "Faltan datos para subir la imagen."
      );
    }

    const nombreArchivo =
      `${Date.now()}_${archivo.name.replace(
        /[^a-zA-Z0-9._-]/g,
        "_"
      )}`;

    const rutaImagen =
     `${destino}/${chatId}/${nombreArchivo}`;

    const imagenRef = ref(storage, rutaImagen);

    await uploadBytes(imagenRef, archivo);

    const imageUrl = await getDownloadURL(imagenRef);

    return imageUrl;
  };

  // Liberar URL al desmontar el componente.
  useEffect(() => {
    return () => {
      if (vistaPreviaRef.current) {
        URL.revokeObjectURL(vistaPreviaRef.current);
      }
    };
  }, []);

  return {
    imagen,
    vistaPrevia,
    seleccionarImagen,
    quitarImagen,
    subirImagen,
  };
}

export default useImagenes;