import { redirect } from "next/navigation";

// El calendario de envíos pasó a ser el calendario general del hub.
export default function CalendarioEnviosViejo() {
  redirect("/administracion-general/calendario");
}
