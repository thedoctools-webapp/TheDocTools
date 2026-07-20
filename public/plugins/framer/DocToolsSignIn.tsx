// DocTools Sign-In | Framer Code Component
// Paste into Framer → Assets → Code → New File → Code Component.
// Configure Client ID, Redirect URI, Scope in the property panel.
//
// OAuth 2.1 + PKCE. No server, no secrets.

import { addPropertyControls, ControlType } from "framer"
import { useEffect, useRef } from "react"

interface Props {
    clientId: string
    redirectUri: string
    scope: string
    label: string
    theme: "dark" | "light"
    issuer: string
}

export default function DocToolsSignIn(props: Props) {
    const { clientId, redirectUri, scope, label, theme, issuer } = props
    const hostRef = useRef<HTMLDivElement>(null)
    const loadedRef = useRef(false)

    useEffect(() => {
        if (!clientId || !hostRef.current || loadedRef.current) return
        loadedRef.current = true
        const script = document.createElement("script")
        script.src = (issuer || "https://thedoctools.lovable.app") + "/sdk/signin.js"
        script.async = true
        script.onload = () => {
            // @ts-expect-error injected global
            const auth = window.DocToolsAuth
            if (!auth || !hostRef.current) return
            auth.init({ clientId, redirectUri, scope, issuer })
            auth.renderButton(hostRef.current, label)
        }
        document.head.appendChild(script)
    }, [clientId, redirectUri, scope, label, issuer])

    return (
        <div
            ref={hostRef}
            data-theme={theme}
            style={{ display: "inline-flex", minHeight: 44 }}
        />
    )
}

DocToolsSignIn.defaultProps = {
    clientId: "",
    redirectUri: "",
    scope: "openid profile email",
    label: "Sign in with DocTools",
    theme: "dark",
    issuer: "https://thedoctools.lovable.app",
}

addPropertyControls(DocToolsSignIn, {
    clientId: { type: ControlType.String, title: "Client ID" },
    redirectUri: { type: ControlType.String, title: "Redirect URI" },
    scope: { type: ControlType.String, title: "Scope" },
    label: { type: ControlType.String, title: "Label" },
    theme: {
        type: ControlType.Enum,
        title: "Theme",
        options: ["dark", "light"],
        optionTitles: ["Dark", "Light"],
    },
    issuer: { type: ControlType.String, title: "Issuer" },
})
