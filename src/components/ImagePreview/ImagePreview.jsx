import "./ImagePreview.css";

function ImagePreview({ vistaPrevia, quitarImagen }) {
  if (!vistaPrevia) return null;
  return <div className="chat-vista-previa">
    <img src={vistaPrevia} alt="Vista previa" />
    <button type="button" className="chat-quitar-imagen" onClick={quitarImagen}>Quitar imagen ✕</button>
  </div>;
}
export default ImagePreview;
