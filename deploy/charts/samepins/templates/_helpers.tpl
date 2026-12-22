{{/* Labels of one component: include with (dict "root" $ "component" "api"). */}}
{{- define "samepins.labels" -}}
{{ include "samepins.selector" . }}
app.kubernetes.io/part-of: samepins
app.kubernetes.io/version: {{ .root.Chart.AppVersion | quote }}
{{- end }}

{{- define "samepins.selector" -}}
app.kubernetes.io/name: {{ .component }}
app.kubernetes.io/instance: {{ .root.Release.Name }}
{{- end }}

{{/* Pod Security "restricted" (docs/infra/security.md "Kubernetes"): the images' node user. */}}
{{- define "samepins.podSecurity" -}}
automountServiceAccountToken: false
enableServiceLinks: false
securityContext:
  runAsNonRoot: true
  runAsUser: 1000
  runAsGroup: 1000
  seccompProfile:
    type: RuntimeDefault
{{- end }}

{{- define "samepins.containerSecurity" -}}
securityContext:
  allowPrivilegeEscalation: false
  readOnlyRootFilesystem: true
  capabilities:
    drop: [ALL]
{{- end }}

{{- define "samepins.image" -}}
image: {{ .image.repository }}:{{ .image.tag }}
imagePullPolicy: {{ .root.Values.images.pullPolicy }}
{{- end }}

{{/* An env var from the database Secret: (dict "root" $ "name" "DATABASE_URL" "key" "app-url"). */}}
{{- define "samepins.dbSecretEnv" -}}
- name: {{ .name }}
  valueFrom:
    secretKeyRef:
      name: {{ .root.Values.database.existingSecret }}
      key: {{ .key }}
{{- end }}
