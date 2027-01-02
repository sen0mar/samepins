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
{{- include "samepins.secretEnv" (dict "secret" .root.Values.database.existingSecret "name" .name "key" .key) }}
{{- end }}

{{/* An env var from any Secret: (dict "secret" "samepins-auth" "name" … "key" …). With "optional" true the pod starts without it. */}}
{{- define "samepins.secretEnv" -}}
- name: {{ .name }}
  valueFrom:
    secretKeyRef:
      name: {{ .secret }}
      key: {{ .key }}
      {{- if .optional }}
      optional: true
      {{- end }}
{{- end }}

{{/* Where errors go, and the release they belong to: the image's tag without its checksum. (dict "root" $ "image" .Values.images.api) */}}
{{- define "samepins.sentryEnv" -}}
{{- with .root.Values.sentry.dsn }}
- name: SENTRY_DSN
  value: {{ . | quote }}
- name: RELEASE
  value: {{ $.image.tag | toString | splitList "@" | first | quote }}
{{- end }}
{{- end }}

{{/* How a pod gets an AWS role, in two parts (deploy/flux/README.md): its settings, with the role's ARN or ''… */}}
{{- define "samepins.awsRoleEnv" -}}
{{- if . }}
- { name: AWS_REGION, value: eu-west-1 }
- { name: AWS_ROLE_ARN, value: {{ . | quote }} }
- { name: AWS_WEB_IDENTITY_TOKEN_FILE, value: /var/run/secrets/aws/token }
{{- end }}
{{- end }}

{{/* …and the token that proves who it is, mounted at /var/run/secrets/aws. */}}
{{- define "samepins.awsRoleVolume" -}}
- name: aws-token
  projected:
    sources:
      - serviceAccountToken: { path: token, audience: sts.amazonaws.com, expirationSeconds: 3600 }
{{- end }}

{{/*
A Job that Helm runs around a release: one program of the API image, a few tries, then it counts as
failed. It stays until the next one, for its logs.
(dict "root" $ "name" … "entry" "x.js" "hook" "post-upgrade" "weight" 0 "env" "…YAML…"), and:
"podLabels" (dict …); "retries" 0, if the program tries again by itself; "awsRole" "arn:…", whose service account has the Job's name.
*/}}
{{- define "samepins.job" -}}
{{- $job := dict "root" .root "component" .name -}}
apiVersion: batch/v1
kind: Job
metadata:
  name: {{ .name }}
  labels: {{- include "samepins.labels" $job | nindent 4 }}
  annotations:
    helm.sh/hook: {{ .hook }}
    helm.sh/hook-weight: {{ .weight | quote }}
    helm.sh/hook-delete-policy: before-hook-creation
spec:
  backoffLimit: {{ hasKey . "retries" | ternary .retries 2 }}
  activeDeadlineSeconds: 300
  template: {{- include "samepins.jobPod" . | nindent 4 }}
{{- end }}

{{/*
The pod of a Job: one program of the API image. Of the same dict as "samepins.job": "name", "entry", "env",
"podLabels", "awsRole", and: "argument", for a program that does several jobs; "resources", if not those of `jobs`.
*/}}
{{- define "samepins.jobPod" -}}
metadata:
  labels:
    {{- include "samepins.labels" (dict "root" .root "component" .name) | nindent 4 }}
    {{- with .podLabels }}
    {{- toYaml . | nindent 4 }}
    {{- end }}
spec:
  {{- include "samepins.podSecurity" . | nindent 2 }}
  {{- if .awsRole }}
  serviceAccountName: {{ .name }}
  {{- end }}
  restartPolicy: Never
  containers:
    - name: {{ .name }}
      {{- include "samepins.image" (dict "root" .root "image" .root.Values.images.api) | nindent 6 }}
      {{- include "samepins.containerSecurity" . | nindent 6 }}
      command: [node, --enable-source-maps, dist/{{ .entry }}{{ with .argument }}, {{ . }}{{ end }}]
      env:
        {{- .env | nindent 8 }}
        {{- include "samepins.awsRoleEnv" .awsRole | nindent 8 }}
      resources: {{- toYaml (.resources | default .root.Values.jobs.resources) | nindent 8 }}
      {{- if .awsRole }}
      volumeMounts:
        - { name: aws-token, mountPath: /var/run/secrets/aws, readOnly: true }
      {{- end }}
  {{- if .awsRole }}
  volumes:
    {{- include "samepins.awsRoleVolume" . | nindent 4 }}
  {{- end }}
{{- end }}

{{/* Out to the internet on 443, never to a private address (the cluster's controls, the server). */}}
{{- define "samepins.internetEgress" -}}
- to:
    - ipBlock:
        cidr: 0.0.0.0/0
        except: [10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, 169.254.0.0/16]
  ports: [{ port: 443 }]
{{- end }}
